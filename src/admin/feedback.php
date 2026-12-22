<?php
// Admin panel's feedback: /admin/feedback, in the admin panel's side menu (adminListsMenuHtml()).
// Everyone but site admins gets a 404, so it doesn't show that the page is here.
//
// The feedback users have sent from the Feedback button in the side bar (otherPages/feedback.php,
// assets/php/feedback.php), in folders the site admins make themselves, like a file explorer (feedbackFolders.php has
// the folders, feedbackExplorer.php draws it, and says what the address can ask for: ?folder=, ?view=all, ?status=,
// ?page=). In each folder the ones in progress come first (with who's on it and since when), then new, seen
// and done, each newest first. Only new ones count on the Overview's Needs a look, in the side menu and on Admin in the side bar.
//
// Forms (action=):
// - with feedback=id: seen, done, new (from seen or done) and delete; reply (with reply=the message) marks it as done
//   and sends the user a notification with the message (hbHubFeedbackReply()), only this one sends one; start (with
//   assignee=the admin who works on it) and stop, both with was=who had it on the page, so nobody takes over by accident
// - move, with feedback[]=ids and to=the folder
// - folderNew (folder=the one it goes in, name=), folderRename (folder=, name=), folderMove (folder=, to=) and
//   folderDelete (folder=, with items= and inside=, what the warning said is in it). Folder 0 is Feedback itself.
// Each one is logged in the admin log (assets/php/adminLog.php). They go back to the same view with a toast.
//
// feedbackExplorer.js does the same without reloading: with Accept: application/json a form answers {html, version, url,
// new, message} (and error, with a 4xx, when it didn't work: html is then how things are now), and a GET the same
// without a message, or just {version, new} when ?version= is the one it has. That's its polling, so what
// the other admin does shows up by itself. The nav bar's request comes along (?nav=, hbHubNavRide()).
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/admin.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/feedback.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/feedbackFolders.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/feedbackExplorer.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navUpdates.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/toast.php';

adminOnly($hbHubUser);

$db = hbHubDatabase();
$adminId = (int) $hbHubUser['userId'];
$adminWantsJson = str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');
header('Cache-Control: no-store'); // the page and the JSON have the same address

/**
 * A whole number from the form, or null when it isn't one.
 */
function adminFeedbackPostId(mixed $value): ?int
{
    return is_string($value) && ctype_digit($value) && strlen($value) <= 9 ? (int) $value : null;
}

/**
 * Does what a form asks for and logs it. Returns [its toast, whether that's an error].
 *
 * @return array{string, bool}
 */
function adminFeedbackAct(PDO $db, string $action, int $adminId): array
{
    $bad = ['adminFeedbackBad', true];
    $feedbackId = adminFeedbackPostId($_POST['feedback'] ?? null);
    $folderId = adminFeedbackPostId($_POST['folder'] ?? null);
    $to = adminFeedbackPostId($_POST['to'] ?? null);

    if (in_array($action, ['seen', 'done', 'new', 'delete', 'reply'], true)) {
        $reply = $action === 'reply' ? hbHubFeedbackReplyText($_POST['reply'] ?? null) : null;
        if ($feedbackId === null) {
            return $bad;
        }
        if ($action === 'reply' && $reply === null) {
            return ['adminFeedbackReplyMissing', true];
        }
        $isChanged = match ($action) {
            'delete' => hbHubFeedbackDelete($db, $feedbackId),
            'reply' => hbHubFeedbackReply($db, $feedbackId, $adminId, $reply),
            'seen' => hbHubFeedbackSetSeen($db, $feedbackId, $adminId),
            default => hbHubFeedbackSetDone($db, $feedbackId, $action === 'done', $adminId),
        };
        if (!$isChanged) {
            return ['adminFeedbackUnchanged', true];
        }
        if ($action === 'reply') {
            // The reply goes in the log as its reason (the popup asks for the reply instead of a reason, and both are
            // at most 500 characters), so the other admins can see what was said
            adminLogWrite($db, $adminId, 'feedback.reply', null, null, ['feedbackId' => $feedbackId], $reply);
        } else {
            adminLog($db, $adminId, 'feedback.' . $action, null, null, ['feedbackId' => $feedbackId]);
        }
        return [['seen' => 'adminFeedbackSeen', 'done' => 'adminFeedbackDone', 'new' => 'adminFeedbackNew',
            'delete' => 'adminFeedbackDeleted', 'reply' => 'adminFeedbackReplied'][$action], false];
    }

    if ($action === 'start' || $action === 'stop') {
        $was = adminFeedbackPostId($_POST['was'] ?? null);
        $assigneeId = $action === 'start' ? adminFeedbackPostId($_POST['assignee'] ?? null) : null;
        if ($feedbackId === null || $was === null || ($action === 'start' && $assigneeId === null)) {
            return $bad;
        }
        $error = hbHubFeedbackAssign($db, $feedbackId, $assigneeId, $was, $adminId);
        if ($error !== null) {
            return [$error === 'taken' ? 'adminFeedbackTaken' : ($error === 'notAdmin' ? 'adminFeedbackBad' : 'adminFeedbackUnchanged'), true];
        }
        if ($assigneeId !== $was) {
            adminLog($db, $adminId, 'feedback.' . $action, $assigneeId, null, ['feedbackId' => $feedbackId]);
        }
        return [$action === 'start' ? 'adminFeedbackStarted' : 'adminFeedbackStopped', false];
    }

    if ($action === 'move') {
        $ids = is_array($_POST['feedback'] ?? null) ? array_map(adminFeedbackPostId(...), array_values($_POST['feedback'])) : [];
        if ($ids === []) {
            return ['adminFeedbackNoneSelected', true];
        }
        if ($to === null || in_array(null, $ids, true) || count($ids) > HBHUB_FEEDBACK_MOVE_MAX) {
            return $bad;
        }
        $moved = 0;
        $error = hbHubFeedbackMove($db, $ids, $to, $moved);
        if ($error === null && $moved > 0) {
            adminLog($db, $adminId, 'feedback.move', null, null, ['feedbackIds' => $ids, 'folderId' => $to]);
        }
        return $error !== null ? [HBHUB_FEEDBACK_FOLDER_ERRORS[$error], true] : ['adminFeedbackMoved', false];
    }

    if ($folderId === null || ($action === 'folderMove' && $to === null)) {
        return $bad;
    }
    $logId = $folderId;
    $error = match ($action) {
        'folderNew' => hbHubFeedbackFolderCreate($db, $folderId, $_POST['name'] ?? null, $adminId, $logId),
        'folderRename' => hbHubFeedbackFolderRename($db, $folderId, $_POST['name'] ?? null),
        'folderMove' => hbHubFeedbackFolderMove($db, $folderId, $to),
        'folderDelete' => hbHubFeedbackFolderDelete($db, $folderId, adminFeedbackPostId($_POST['items'] ?? null) ?? -1,
            adminFeedbackPostId($_POST['inside'] ?? null) ?? -1),
    };
    if ($error !== null) {
        return [HBHUB_FEEDBACK_FOLDER_ERRORS[$error], true];
    }
    adminLog($db, $adminId, 'feedback.' . $action, null, null, ['folderId' => $logId]);
    return [['folderNew' => 'adminFolderNew', 'folderRename' => 'adminFolderRenamed', 'folderMove' => 'adminFolderMoved',
        'folderDelete' => 'adminFolderDeleted'][$action], false];
}

$adminToast = null;
$adminIsError = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // A folder that's deleted while it's open: go to the one it was in
    $adminFolders = hbHubFeedbackFolders($db);
    $adminView = adminFeedbackView($_GET, $adminFolders);
    $adminUp = array_reverse(array_column(hbHubFeedbackFolderPath($adminFolders, $adminView['folder']), 'id'));

    $adminAction = $_POST['action'] ?? null;
    [$adminToast, $adminIsError] = in_array($adminAction, ['seen', 'done', 'new', 'delete', 'reply', 'start', 'stop', 'move',
        'folderNew', 'folderRename', 'folderMove', 'folderDelete'], true)
        ? adminFeedbackAct($db, $adminAction, $adminId) : ['adminFeedbackBad', true];

    $adminFolders = hbHubFeedbackFolders($db);
    foreach ($adminUp as $adminUpId) {
        if (isset($adminFolders[$adminUpId])) {
            if ($adminUpId !== $adminView['folder']) {
                $adminView = ['folder' => $adminUpId, 'status' => null, 'page' => 1] + $adminView;
            }
            break;
        }
    }
    if (!$adminWantsJson) {
        // Back to the same view with a toast, so reloading doesn't send the form again
        hbHubSetToast($adminToast);
        header('Location: ' . adminFeedbackUrl($adminView) . '#list', true, 303);
        exit;
    }
} else {
    $adminFolders = hbHubFeedbackFolders($db);
    $adminView = adminFeedbackView($_GET, $adminFolders);
}

$adminHtml = adminFeedbackExplorerHtml($db, $adminFolders, $adminView, $adminId);
$adminVersion = hash('xxh128', $adminHtml);

if ($adminWantsJson) {
    $adminAnswer = ['version' => $adminVersion, 'new' => $adminFolders[0]['new']];
    if ($adminToast !== null || ($_GET['version'] ?? null) !== $adminVersion) {
        $adminAnswer += ['html' => $adminHtml, 'url' => adminFeedbackUrl($adminView)];
    }
    if ($adminToast !== null) {
        $adminAnswer['message'] = HBHUB_TOASTS[$adminToast];
        if ($adminIsError) {
            http_response_code(409);
            $adminAnswer['error'] = $adminToast;
        }
    }
    header('Content-Type: application/json');
    echo json_encode($adminAnswer + array_filter(['nav' => hbHubNavRide($db, $hbHubUser)]), JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/settings.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/settings.css') ?>">
    <link rel="stylesheet" href="/assets/css/admin.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/admin.css') ?>">
    <script src="/assets/js/admin.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/admin.js') ?>" defer></script>
    <script src="/assets/js/feedbackExplorer.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/feedbackExplorer.js') ?>" defer></script>
    <title>Feedback - Admin panel - HB Hub</title>
    <meta name="robots" content="noindex">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="settings settings-page admin admin-feedback-page">
        <div class="settings-layout">
            <!-- Users, chats, banned pictures or feedback, each with how many there are in all (new feedback only: not seen or done) -->
            <?= adminListsMenuHtml($db, 'feedback') ?>

            <div class="settings-content">
                <h1>Admin panel</h1>

                <section class="card settings-card" id="list" aria-labelledby="admin-list-heading">
                    <div class="settings-card-head">
                        <div>
                            <h2 id="admin-list-heading">Feedback</h2>
                            <p class="settings-intro">What users have sent with the Feedback button in the side bar. Sort it into folders, press Start on what you're working on so nobody else does it too, and mark it as done once it's dealt with.</p>
                        </div>
                    </div>
                    <div class="admin-explorer" data-feedback-explorer data-version="<?= $adminVersion ?>"><?= $adminHtml ?></div>
                    <!-- What just happened, from feedbackExplorer.js, at the bottom of the screen -->
                    <p class="admin-feedback-message" role="status" data-feedback-message></p>
                </section>
            </div>
        </div>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
