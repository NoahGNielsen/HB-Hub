<?php
// The 3-hour tasks for tasks.js, as JSON (hbHubTasksState() in assets/php/casino/tasks.php), with the chips:
// - GET /casino/task-chips is the tasks right now, as "tasks", and "chips". tasks.js asks when a round ends, for the
//   new round's tasks; the rest of the time they come along with the nav polling ("tasks" in navUpdates.php).
// - POST action=collect&task=<key> collects a task that's done. "claimed" says whether it did (false when it wasn't
//   done, was already collected, like in another tab, or the round has just ended), "claimedAmount" how many chips the
//   task gave and "bonusAmount" what the bonus for collecting every task of the round added (0 when it didn't).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/tasks.php';
hbHubCasinoJson($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$userId = (int) $hbHubUser['userId'];

$response = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $task = $_POST['task'] ?? null;
    if (($_POST['action'] ?? null) !== 'collect' || !is_string($task) || !array_key_exists($task, HBHUB_TASKS)) {
        http_response_code(400);
        echo json_encode(['error' => 'unknownAction']);
        exit;
    }
    $collected = hbHubTasksCollect($db, $hbHubUser, $task);
    $response['claimed'] = $collected !== null;
    $response['claimedAmount'] = $collected['chips'] ?? 0;
    $response['bonusAmount'] = $collected['bonus'] ?? 0;
} elseif ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['error' => 'badMethod']);
    exit;
}

$response['tasks'] = hbHubTasksState($db, $hbHubUser);
$response['chips'] = hbHubCasinoWallet($db, $userId)['chips'];
echo json_encode($response);
