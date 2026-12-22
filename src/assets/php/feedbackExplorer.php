<?php
// Draws the admin panel's Feedback page (admin/feedback.php) like a file explorer: the folder tree on the left, and next
// to it the way to the open folder, its buttons, the folders in it and the feedback in it. The same HTML is used when
// the page is opened and when feedbackExplorer.js swaps in a newer one, so both always look the same. It must only
// change when the data does (no "2 minutes ago"), as the page compares it to see if there's something new.
//
// What's shown is a view, from the address (adminFeedbackView()): folder=id (none is Feedback itself, the top) or
// view=all (every folder's feedback in one list), status= (one of ADMIN_FEEDBACK_STATUSES) and page=.
// Every form goes to the page with action= and works without JS too, except Reply. The hooks feedbackExplorer.js uses:
// data-drop-folder (a folder things can be dropped on), data-drag-folder, data-drag-feedback, and ids on what can
// have the focus, so it's kept when the HTML is swapped. data-no-reason is for admin.js: no popup asking why.
require_once __DIR__ . '/admin.php';
require_once __DIR__ . '/feedbackFolders.php';
require_once __DIR__ . '/userAvatar.php';

const ADMIN_FEEDBACK_SHOWN = 30; // per page
const ADMIN_FEEDBACK_PATH = '/admin/feedback';
// ?status= => what it's called and its WHERE
const ADMIN_FEEDBACK_STATUSES = [
    'new' => ['New', HBHUB_FEEDBACK_NEW_SQL],
    'progress' => ['In progress', HBHUB_FEEDBACK_PROGRESS_SQL],
    'seen' => ['Seen', 'feedbackDoneTimestamp IS NULL AND feedbackSeenTimestamp IS NOT NULL AND NOT (' . HBHUB_FEEDBACK_PROGRESS_SQL . ' IS TRUE)'],
    'done' => ['Done', 'feedbackDoneTimestamp IS NOT NULL'],
];

/**
 * What the address asks for. A folder that isn't there (any more) becomes Feedback itself.
 *
 * @return array{all: bool, folder: int, status: ?string, page: int}
 */
function adminFeedbackView(array $query, array $folders): array
{
    $number = fn (string $name): int => is_string($query[$name] ?? null) && ctype_digit($query[$name]) && strlen($query[$name]) <= 9 ? (int) $query[$name] : 0;
    $status = $query['status'] ?? null;
    return [
        'all' => ($query['view'] ?? null) === 'all',
        'folder' => ($query['view'] ?? null) !== 'all' && isset($folders[$number('folder')]) ? $number('folder') : 0,
        'status' => is_string($status) && isset(ADMIN_FEEDBACK_STATUSES[$status]) ? $status : null,
        'page' => max(1, $number('page')),
    ];
}

/**
 * The address of a view, or of the same view with something else in it.
 */
function adminFeedbackUrl(array $view, array $change = []): string
{
    $view = $change + $view;
    $query = http_build_query(array_filter([
        'view' => $view['all'] ? 'all' : null,
        'folder' => !$view['all'] && $view['folder'] > 0 ? $view['folder'] : null,
        'status' => $view['status'],
        'page' => $view['page'] > 1 ? $view['page'] : null,
    ], fn (mixed $value): bool => $value !== null));
    return ADMIN_FEEDBACK_PATH . ($query !== '' ? '?' . $query : '');
}

/**
 * How many, with the word for one or more: "1 folder", "3 folders".
 */
function adminFeedbackCount(int $count, string $one, string $more): string
{
    return number_format($count) . ' ' . ($count === 1 ? $one : $more);
}

/**
 * <option>s for every folder, Feedback itself first, indented like the tree. $without is a folder that can't be picked,
 * and neither can the ones inside it (for moving that folder).
 */
function adminFeedbackFolderOptions(array $folders, int $selected, ?int $without = null): string
{
    $html = '';
    foreach ($folders as $folder) {
        if ($without !== null && hbHubFeedbackFolderIsInside($folders, $folder['id'], $without)) {
            continue;
        }
        $html .= '<option value="' . $folder['id'] . '"' . ($folder['id'] === $selected ? ' selected' : '') . '>'
            . str_repeat('&nbsp;&nbsp;&nbsp;', $folder['depth']) . htmlspecialchars($folder['name']) . '</option>';
    }
    return $html;
}

/**
 * A folder's numbers: how much feedback is right in it, so the same as the list shows when it's opened (the folders
 * inside it have their own numbers), and in orange how many of them are new. With $all (Everything) the folders inside
 * it count too.
 */
function adminFeedbackFolderCountHtml(array $folder, bool $all = false): string
{
    [$items, $new] = $all ? [$folder['items'], $folder['new']] : [$folder['own'], $folder['ownNew']];
    return '<span class="admin-folder-counts">'
        . ($new > 0 ? '<span class="settings-menu-count is-new">' . number_format($new) . '<span class="settings-visually-hidden"> new of</span></span> ' : '')
        . '<span class="settings-menu-count">' . number_format($items) . '<span class="settings-visually-hidden"> feedback</span></span></span>';
}

/**
 * The folder tree, as lists in lists, starting with the folder $folderId.
 */
function adminFeedbackTreeHtml(array $folders, array $view, int $folderId = 0): string
{
    $folder = $folders[$folderId];
    $isOpen = !$view['all'] && $view['folder'] === $folderId;
    $html = '<li data-tree-folder="' . $folderId . '"><a class="admin-folder-link" id="tree-' . $folderId . '" href="'
        . htmlspecialchars(adminFeedbackUrl(['all' => false, 'folder' => $folderId, 'status' => null, 'page' => 1])) . '" data-drop-folder="' . $folderId . '"'
        . ($folderId > 0 ? ' data-drag-folder="' . $folderId . '"' : ' draggable="false"') . ($isOpen ? ' aria-current="page"' : '') . '>'
        . hbHubIcon('folder') . '<span class="admin-folder-name">' . htmlspecialchars($folder['name']) . '</span>' . adminFeedbackFolderCountHtml($folder) . '</a>';
    $inside = '';
    foreach ($folders as $child) {
        if ($child['parentId'] === $folderId) {
            $inside .= adminFeedbackTreeHtml($folders, $view, $child['id']);
        }
    }
    return $html . ($inside !== '' ? '<ul>' . $inside . '</ul>' : '') . '</li>';
}

/**
 * One feedback: who sent it, when and from where, its status, the text, who's working on it, and its buttons.
 */
function adminFeedbackItemHtml(array $feedback, array $folders, array $admins, array $view, int $meId): string
{
    $id = (int) $feedback['feedbackId'];
    $isDone = $feedback['feedbackDoneTimestamp'] !== null;
    $isProgress = (bool) $feedback['isProgress'];
    $isSeen = !$isDone && !$isProgress && $feedback['feedbackSeenTimestamp'] !== null; // looked at, but nobody is on it
    $name = $feedback['userName'] ?? 'Deleted User';
    $assigneeId = $isProgress ? (int) $feedback['feedbackProgressUserId'] : 0;
    $devSite = hbHubDevSiteName((int) $feedback['feedbackFromDev']);
    $action = htmlspecialchars(adminFeedbackUrl($view)) . '#list';
    $folderId = isset($folders[(int) $feedback['feedbackFolderId']]) ? (int) $feedback['feedbackFolderId'] : 0;
    // A small form with one button: its action= and what else it sends
    $form = fn (string $do, string $label, string $class, string $attributes = '', string $fields = ''): string =>
        '<form action="' . $action . '" method="post"' . $attributes . '><input type="hidden" name="action" value="' . $do . '">'
        . '<input type="hidden" name="feedback" value="' . $id . '">' . $fields
        . '<button type="submit" class="btn btn-compact btn-sm ' . $class . '" id="feedback-' . $id . '-' . $do . '">' . $label . '</button></form>';
    $by = fn (string $what, string $time, mixed $byId, ?string $byName): string => '<span class="admin-small">' . $what . ' ' . adminTime($time)
        . ($byId !== null ? ' by <a class="admin-link" href="/admin/user?user=' . (int) $byId . '">' . htmlspecialchars((string) $byName) . '</a>' : '') . '</span>';
    ob_start();
    ?>
    <li class="admin-feedback-item<?= $isDone || $isSeen ? ' is-done' : '' ?><?= $isProgress ? ' is-progress' : '' ?>" data-feedback="<?= $id ?>">
        <div class="admin-feedback-head">
            <label class="admin-feedback-pick" title="Select, to move it to a folder">
                <input type="checkbox" name="feedback[]" value="<?= $id ?>" form="feedback-move" id="feedback-<?= $id ?>-pick" autocomplete="off">
                <span class="settings-visually-hidden">Select feedback #<?= $id ?> from <?= htmlspecialchars($name) ?></span>
            </label>
            <span class="admin-feedback-grip" data-drag-feedback="<?= $id ?>" title="Drag it to a folder" hidden><?= hbHubIcon('grip', '', 20) ?></span>
            <span class="admin-feedback-from">
                <?php if ($feedback['feedbackUserId'] !== null): ?>
                    <?= adminAvatarHtml(hbHubAvatarUrl((int) $feedback['feedbackUserId'], $feedback['userAvatarAttachmentId'] !== null ? (int) $feedback['userAvatarAttachmentId'] : null), $name) ?>
                    <a class="admin-link" href="/admin/user?user=<?= (int) $feedback['feedbackUserId'] ?>"><?= htmlspecialchars($name) ?></a>
                <?php else: ?>
                    <?= adminAvatarHtml(null, $name) ?>
                    <span class="admin-muted"><?= htmlspecialchars($name) ?></span>
                <?php endif; ?>
            </span>
            <span class="admin-small"><?= adminTime($feedback['feedbackCreatedTimestamp']) ?></span>
            <?php if ($feedback['feedbackPage'] !== null): ?>
                <span class="admin-small">from <a class="admin-link admin-mono" href="<?= htmlspecialchars($feedback['feedbackPage']) ?>"><?= htmlspecialchars($feedback['feedbackPage']) ?></a></span>
            <?php endif; ?>
            <?php if ($view['all'] && $folderId > 0): ?>
                <span class="admin-small">in <a class="admin-link" href="<?= htmlspecialchars(adminFeedbackUrl(['all' => false, 'folder' => $folderId, 'status' => null, 'page' => 1])) ?>"><?= htmlspecialchars(implode(' / ', array_column(array_slice(hbHubFeedbackFolderPath($folders, $folderId), 1), 'name'))) ?></a></span>
            <?php endif; ?>
            <?php if ($devSite !== null): ?>
                <span class="settings-status admin-feedback-dev" title="Sent from the <?= htmlspecialchars($devSite) ?> site, not the live one"><?= htmlspecialchars($devSite) ?></span>
            <?php endif; ?>
            <span class="settings-status<?= $isProgress ? ' is-progress' : ($isDone || $isSeen ? '' : ' is-on') ?>"><?= $isDone ? 'Done' : ($isProgress ? 'In progress' : ($isSeen ? 'Seen' : 'New')) ?></span>
        </div>
        <p class="admin-feedback-text"><?= nl2br(htmlspecialchars(hbHubFeedbackTidy($feedback['feedbackContent']))) ?></p>
        <?php if (!$isDone): ?>
            <div class="admin-feedback-work">
                <?php if ($isProgress): ?>
                    <span class="admin-feedback-from">
                        <?= adminAvatarHtml($assigneeId > 0 ? hbHubAvatarUrl($assigneeId, $feedback['progressAvatarId'] !== null ? (int) $feedback['progressAvatarId'] : null) : null, $feedback['progressName'] ?? '?') ?>
                        <span><strong><?= $assigneeId === $meId ? 'You' : htmlspecialchars($feedback['progressName'] ?? 'Deleted User') ?></strong>
                            <?= $assigneeId === $meId ? 'are' : 'is' ?> on it since <time datetime="<?= date('Y-m-d\TH:i', strtotime($feedback['feedbackProgressTimestamp'])) ?>"><?= adminTime($feedback['feedbackProgressTimestamp']) ?></time></span>
                    </span>
                <?php else: ?>
                    <span class="admin-small">Nobody is on it</span>
                <?php endif; ?>
                <form action="<?= $action ?>" method="post" data-no-reason>
                    <input type="hidden" name="action" value="start">
                    <input type="hidden" name="feedback" value="<?= $id ?>">
                    <input type="hidden" name="was" value="<?= $assigneeId ?>">
                    <label class="settings-visually-hidden" for="feedback-<?= $id ?>-assignee">Who works on it</label>
                    <select class="input input-compact" name="assignee" id="feedback-<?= $id ?>-assignee" autocomplete="off">
                        <?php foreach ($admins as $adminId => $adminName): ?>
                            <option value="<?= $adminId ?>"<?= $adminId === ($assigneeId ?: $meId) ? ' selected' : '' ?>><?= htmlspecialchars($adminName) ?><?= $adminId === $meId ? ' (you)' : '' ?></option>
                        <?php endforeach; ?>
                    </select>
                    <button type="submit" class="btn btn-compact btn-secondary btn-sm" id="feedback-<?= $id ?>-start"><?= $isProgress ? 'Hand over' : 'Start' ?></button>
                </form>
                <?= $isProgress ? $form('stop', 'Stop', 'btn-secondary', ' data-no-reason', '<input type="hidden" name="was" value="' . $assigneeId . '">') : '' ?>
            </div>
        <?php endif; ?>
        <div class="admin-feedback-foot">
            <?= $isDone ? $by('Done', $feedback['feedbackDoneTimestamp'], $feedback['feedbackDoneByUserId'], $feedback['doneByName']) : '' ?>
            <?= $isSeen ? $by('Seen', $feedback['feedbackSeenTimestamp'], $feedback['feedbackSeenByUserId'], $feedback['seenByName']) : '' ?>
            <?php // Reply: admin.js asks for the message in its popup, sent as `reply`, so it's hidden without JS ?>
            <?= !$isDone && $feedback['feedbackUserId'] !== null
                ? $form('reply', 'Reply, and mark completed', 'btn-secondary', ' data-reply-to="' . htmlspecialchars($name) . '" hidden') : '' ?>
            <?php // New: Mark as seen. Seen or done: Mark as new, to undo it. In progress: neither, Stop is the way back ?>
            <?= $isDone || $isSeen ? $form('new', 'Mark as new', 'btn-secondary') : (!$isProgress ? $form('seen', 'Mark as seen', 'btn-secondary') : '') ?>
            <?= !$isDone ? $form('done', 'Mark as done', 'btn-primary') : '' ?>
            <?= $form('delete', 'Delete', 'btn-danger btn-outline', ' data-confirm="Delete this feedback? It can\'t be brought back."') ?>
        </div>
    </li>
    <?php
    return ob_get_clean();
}

/**
 * Everything inside the Feedback card: the tree, and the open folder. $view (adminFeedbackView()) gets its page moved
 * back when there aren't that many.
 */
function adminFeedbackExplorerHtml(PDO $db, array $folders, array &$view, int $meId): string
{
    $folder = $folders[$view['folder']];
    $admins = hbHubFeedbackAdmins($db);
    $where = $view['all'] ? 'TRUE' : ($view['folder'] > 0 ? 'feedbackFolderId = ' . $view['folder'] : 'feedbackFolderId IS NULL');

    // How many of each status here, for the filter
    $counts = $db->query('SELECT COUNT(*) AS total' . implode('', array_map(
        fn (string $status): string => ', COALESCE(SUM(' . ADMIN_FEEDBACK_STATUSES[$status][1] . '), 0) AS `' . $status . '`', array_keys(ADMIN_FEEDBACK_STATUSES)))
        . ' FROM `HBHub-Feedback` WHERE ' . $where)->fetch();
    $total = (int) $counts[$view['status'] ?? 'total'];
    $pages = max(1, intdiv($total + ADMIN_FEEDBACK_SHOWN - 1, ADMIN_FEEDBACK_SHOWN));
    $view['page'] = min($view['page'], $pages);
    $first = ($view['page'] - 1) * ADMIN_FEEDBACK_SHOWN;

    // Picked on their own first, so the WHEREs (which have no table alias) can be used as they are
    $list = $db->query('SELECT f.*, f.feedbackDoneTimestamp IS NULL AND COALESCE(f.feedbackProgressTimestamp >= f.feedbackSeenTimestamp, 0) AS isProgress,
            u.userName, u.userAvatarAttachmentId, du.userName AS doneByName, su.userName AS seenByName,
            pu.userName AS progressName, pu.userAvatarAttachmentId AS progressAvatarId
        FROM (SELECT * FROM `HBHub-Feedback` WHERE ' . $where . ($view['status'] !== null ? ' AND (' . ADMIN_FEEDBACK_STATUSES[$view['status']][1] . ')' : '') . ') f
        LEFT JOIN `HBHub-Users` u ON u.userId = f.feedbackUserId
        LEFT JOIN `HBHub-Users` du ON du.userId = f.feedbackDoneByUserId
        LEFT JOIN `HBHub-Users` su ON su.userId = f.feedbackSeenByUserId
        LEFT JOIN `HBHub-Users` pu ON pu.userId = f.feedbackProgressUserId
        ORDER BY isProgress DESC, f.feedbackDoneTimestamp IS NOT NULL, f.feedbackSeenTimestamp IS NOT NULL, f.feedbackId DESC
        LIMIT ' . ADMIN_FEEDBACK_SHOWN . ' OFFSET ' . $first)->fetchAll();

    $action = htmlspecialchars(adminFeedbackUrl($view)) . '#list';
    $isFolder = !$view['all'] && $view['folder'] > 0;
    $subfolders = $view['all'] ? [] : array_filter($folders, fn (array $child): bool => $child['parentId'] === $folder['id']);
    $allView = ['all' => true, 'folder' => 0, 'status' => null, 'page' => 1];
    ob_start();
    ?>
    <nav class="admin-folder-tree" aria-label="Folders">
        <ul>
            <li><a class="admin-folder-link" id="tree-all" draggable="false" href="<?= htmlspecialchars(adminFeedbackUrl($allView)) ?>"<?= $view['all'] ? ' aria-current="page"' : '' ?>><?= hbHubIcon('globe') ?><span class="admin-folder-name">Everything</span><?= adminFeedbackFolderCountHtml($folders[0], true) ?></a></li>
            <?= adminFeedbackTreeHtml($folders, $view) ?>
        </ul>
    </nav>
    <div class="admin-folder-main">
        <nav class="admin-folder-path" aria-label="Where you are">
            <ol>
                <?php if ($view['all']): ?>
                    <li><span aria-current="page">Everything</span></li>
                <?php else: ?>
                    <?php foreach (hbHubFeedbackFolderPath($folders, $folder['id']) as $step): ?>
                        <li><?php if ($step['depth'] > 0): ?><?= hbHubIcon('chevron-right') ?><?php endif; ?><?php if ($step['id'] === $folder['id']): ?><span aria-current="page"><?= htmlspecialchars($step['name']) ?></span><?php else: ?><a id="path-<?= $step['id'] ?>" draggable="false" data-drop-folder="<?= $step['id'] ?>" href="<?= htmlspecialchars(adminFeedbackUrl(['all' => false, 'folder' => $step['id'], 'status' => null, 'page' => 1])) ?>"><?= htmlspecialchars($step['name']) ?></a><?php endif; ?></li>
                    <?php endforeach; ?>
                <?php endif; ?>
            </ol>
        </nav>

        <?php if (!$view['all']): ?>
            <div class="admin-folder-tools">
                <?php if ($folder['depth'] < HBHUB_FEEDBACK_FOLDER_DEPTH_MAX): ?>
                    <details name="folder-tool">
                        <summary class="btn btn-compact btn-secondary btn-sm" id="folder-new"><?= hbHubIcon('plus') ?> New folder</summary>
                        <form action="<?= $action ?>" method="post" data-no-reason>
                            <input type="hidden" name="action" value="folderNew">
                            <input type="hidden" name="folder" value="<?= $folder['id'] ?>">
                            <label class="settings-label" for="folder-new-name">Name</label>
                            <input class="input input-compact" type="text" id="folder-new-name" name="name" maxlength="<?= HBHUB_FEEDBACK_FOLDER_NAME_MAX ?>" autocomplete="off" required>
                            <button type="submit" class="btn btn-compact btn-primary btn-sm">Create</button>
                        </form>
                    </details>
                <?php endif; ?>
                <?php if ($isFolder): ?>
                    <details name="folder-tool">
                        <summary class="btn btn-compact btn-secondary btn-sm" id="folder-rename"><?= hbHubIcon('pencil') ?> Rename</summary>
                        <form action="<?= $action ?>" method="post" data-no-reason>
                            <input type="hidden" name="action" value="folderRename">
                            <input type="hidden" name="folder" value="<?= $folder['id'] ?>">
                            <label class="settings-label" for="folder-rename-name">New name</label>
                            <input class="input input-compact" type="text" id="folder-rename-name" name="name" value="<?= htmlspecialchars($folder['name']) ?>" maxlength="<?= HBHUB_FEEDBACK_FOLDER_NAME_MAX ?>" autocomplete="off" required>
                            <button type="submit" class="btn btn-compact btn-primary btn-sm">Rename</button>
                        </form>
                    </details>
                    <details name="folder-tool">
                        <summary class="btn btn-compact btn-secondary btn-sm" id="folder-move"><?= hbHubIcon('folder') ?> Move</summary>
                        <form action="<?= $action ?>" method="post" data-no-reason>
                            <input type="hidden" name="action" value="folderMove">
                            <input type="hidden" name="folder" value="<?= $folder['id'] ?>">
                            <label class="settings-label" for="folder-move-to">Move it into</label>
                            <select class="input input-compact" id="folder-move-to" name="to" autocomplete="off"><?= adminFeedbackFolderOptions($folders, (int) $folder['parentId'], $folder['id']) ?></select>
                            <button type="submit" class="btn btn-compact btn-primary btn-sm">Move</button>
                        </form>
                    </details>
                    <?php
                    // What the popup warns about. The numbers are sent along, and the server only deletes it when they still fit.
                    $inFolder = array_filter([
                        $folder['inside'] > 0 ? adminFeedbackCount($folder['inside'], 'folder inside it is', 'folders inside it are') . ' deleted too.' : null,
                        $folder['items'] > 0 ? adminFeedbackCount($folder['items'], 'feedback', 'feedback') . ' in it ' . ($folder['items'] === 1 ? 'is' : 'are') . ' kept, and moved up to "'
                            . $folders[$folder['parentId']]['name'] . '".' : null,
                    ]);
                    ?>
                    <form action="<?= $action ?>" method="post" data-confirm="Delete the folder &quot;<?= htmlspecialchars($folder['name']) ?>&quot;?"<?=
                        $inFolder !== [] ? ' data-warning="' . htmlspecialchars('This folder isn\'t empty. ' . implode(' ', $inFolder)) . '"' : '' ?>>
                        <input type="hidden" name="action" value="folderDelete">
                        <input type="hidden" name="folder" value="<?= $folder['id'] ?>">
                        <input type="hidden" name="items" value="<?= $folder['items'] ?>">
                        <input type="hidden" name="inside" value="<?= $folder['inside'] ?>">
                        <button type="submit" class="btn btn-compact btn-danger btn-outline btn-sm" id="folder-delete">Delete folder</button>
                    </form>
                <?php endif; ?>
            </div>
        <?php endif; ?>

        <?php if ($subfolders !== []): ?>
            <ul class="admin-folder-grid" aria-label="Folders in <?= htmlspecialchars($folder['name']) ?>">
                <?php foreach ($subfolders as $child): ?>
                    <li><a class="admin-folder-link" id="open-<?= $child['id'] ?>" data-drop-folder="<?= $child['id'] ?>" data-drag-folder="<?= $child['id'] ?>" href="<?= htmlspecialchars(adminFeedbackUrl(['all' => false, 'folder' => $child['id'], 'status' => null, 'page' => 1])) ?>"><?= hbHubIcon('folder') ?><span class="admin-folder-name"><?= htmlspecialchars($child['name']) ?></span><?= adminFeedbackFolderCountHtml($child) ?></a></li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>

        <nav class="admin-feedback-filter" aria-label="Status">
            <?php foreach ([null, ...array_keys(ADMIN_FEEDBACK_STATUSES)] as $status): ?>
                <a class="btn btn-compact btn-secondary btn-sm" id="filter-<?= $status ?? 'any' ?>" href="<?= htmlspecialchars(adminFeedbackUrl($view, ['status' => $status, 'page' => 1])) ?>"<?= $status === $view['status'] ? ' aria-current="true"' : '' ?>><?= $status !== null ? ADMIN_FEEDBACK_STATUSES[$status][0] : 'Any status' ?> <span><?= number_format((int) $counts[$status ?? 'total']) ?></span></a>
            <?php endforeach; ?>
        </nav>

        <?php if ($list === []): ?>
            <p class="settings-hint"><?= $folders[0]['items'] === 0 ? 'Nobody has sent any feedback yet.'
                : ($view['status'] !== null ? 'Nothing here with that status.' : 'No feedback right in here. Drag some to it, or select some and use Move selected.') ?></p>
        <?php else: ?>
            <form class="admin-feedback-move" id="feedback-move" action="<?= $action ?>" method="post" data-no-reason>
                <input type="hidden" name="action" value="move">
                <label class="settings-hint" for="feedback-move-to">Move selected to</label>
                <select class="input input-compact" id="feedback-move-to" name="to" autocomplete="off"><?= adminFeedbackFolderOptions($folders, $view['folder']) ?></select>
                <button type="submit" class="btn btn-compact btn-secondary btn-sm" id="feedback-move-button">Move selected</button>
            </form>
            <p class="settings-hint admin-list-count"><?= number_format($first + 1) ?>&ndash;<?= number_format($first + count($list)) ?> of <?= number_format($total) ?>, in progress first, then new</p>
            <ul class="admin-feedback-list">
                <?php foreach ($list as $feedback): ?>
                    <?= adminFeedbackItemHtml($feedback, $folders, $admins, $view, $meId) ?>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>

        <?php if ($pages > 1): ?>
            <nav class="admin-pages" aria-label="Pages">
                <?php if ($view['page'] > 1): ?>
                    <a class="btn btn-compact btn-secondary" id="page-previous" href="<?= htmlspecialchars(adminFeedbackUrl($view, ['page' => $view['page'] - 1])) ?>#list" rel="prev">Previous</a>
                <?php endif; ?>
                <span class="admin-pages-text">Page <?= $view['page'] ?> of <?= $pages ?></span>
                <?php if ($view['page'] < $pages): ?>
                    <a class="btn btn-compact btn-secondary" id="page-next" href="<?= htmlspecialchars(adminFeedbackUrl($view, ['page' => $view['page'] + 1])) ?>#list" rel="next">Next</a>
                <?php endif; ?>
            </nav>
        <?php endif; ?>
    </div>
    <?php
    return ob_get_clean();
}
