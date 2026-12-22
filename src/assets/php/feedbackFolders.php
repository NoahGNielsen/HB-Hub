<?php
// The folders site admins sort the feedback into, like folders in a file explorer: they make, rename, move and delete
// their own (e.g. "Ore miner"), folders can be in folders, and each feedback is in one of them or right under Feedback
// (the top, where new feedback lands). All site admins share the same folders. Used by the admin panel's Feedback page
// (admin/feedback.php, and feedbackExplorer.php which draws it).
//
// A folder is a row in HBHub-FeedbackFolders: its name and the folder it's in (folderParentId, NULL at the top). Which
// folder feedback is in is feedbackFolderId in HBHub-Feedback (NULL for the top).
// Deleting a folder never deletes feedback: the folders inside it go too, and all the feedback in them moves up to the
// folder it was in. The page warns first, and sends along what it warned about, so a folder that got something new in
// it since isn't deleted before the admin has seen the new warning.
//
// Everything that changes the folders locks all of them first (hbHubFeedbackFoldersChange()), so two admins can't make
// the same name twice, or move two folders into each other. The functions that change something return null when it
// worked, or what went wrong as a short code, the end of the toast the page shows (HBHUB_FEEDBACK_FOLDER_ERRORS).

const HBHUB_FEEDBACK_FOLDER_NAME_MAX = 60; // characters, the length of folderName
const HBHUB_FEEDBACK_FOLDER_DEPTH_MAX = 6; // folders inside each other
const HBHUB_FEEDBACK_FOLDERS_MAX = 200; // in all
const HBHUB_FEEDBACK_MOVE_MAX = 100; // feedback moved at once, more than a page of it
// What can go wrong => its toast (toast.php)
const HBHUB_FEEDBACK_FOLDER_ERRORS = ['name' => 'adminFolderName', 'taken' => 'adminFolderTaken', 'gone' => 'adminFolderGone',
    'deep' => 'adminFolderDeep', 'inside' => 'adminFolderInside', 'changed' => 'adminFolderChanged', 'many' => 'adminFolderMany'];

/**
 * Every folder, id => folder, in the order the tree shows them: by name, each followed by the ones inside it.
 * 'depth' is 1 at the top. 'items' and 'new' count the feedback in it and in the folders inside it (new is neither seen
 * nor done), 'own' and 'ownNew' only what's right in it, and 'inside' is how many folders are in it, at any depth.
 * Key 0 is Feedback itself, the top, with depth 0.
 *
 * @return array<int, array{id: int, parentId: ?int, name: string, depth: int, own: int, ownNew: int, items: int, new: int, inside: int}>
 */
function hbHubFeedbackFolders(PDO $db): array
{
    $counts = [];
    foreach ($db->query('SELECT COALESCE(feedbackFolderId, 0) AS folderId, COUNT(*) AS items, SUM(' . HBHUB_FEEDBACK_NEW_SQL . ') AS new
        FROM `HBHub-Feedback` GROUP BY feedbackFolderId') as $row) {
        $counts[(int) $row['folderId']] = [(int) $row['items'], (int) $row['new']];
    }
    return hbHubFeedbackFolderTree($db->query('SELECT folderId, folderParentId, folderName FROM `HBHub-FeedbackFolders`')->fetchAll(), $counts);
}

/**
 * Puts the rows of HBHub-FeedbackFolders in order for hbHubFeedbackFolders(). $counts is folder id (0 for the top) =>
 * [feedback right in it, how many of them are new].
 */
function hbHubFeedbackFolderTree(array $rows, array $counts): array
{
    usort($rows, fn (array $a, array $b): int => strnatcasecmp($a['folderName'], $b['folderName']) ?: $a['folderId'] <=> $b['folderId']);
    $children = [];
    foreach ($rows as $row) {
        $children[(int) $row['folderParentId']][] = $row; // NULL is 0, the top
    }

    $folders = [];
    $add = function (int $id, ?int $parentId, string $name, int $depth) use (&$add, &$folders, $children, $counts): void {
        [$items, $new] = $counts[$id] ?? [0, 0];
        $folders[$id] = ['id' => $id, 'parentId' => $parentId, 'name' => $name, 'depth' => $depth, 'own' => $items, 'ownNew' => $new,
            'items' => $items, 'new' => $new, 'inside' => 0];
        foreach ($children[$id] ?? [] as $child) {
            $childId = (int) $child['folderId'];
            $add($childId, $id, $child['folderName'], $depth + 1);
            $folders[$id]['items'] += $folders[$childId]['items'];
            $folders[$id]['new'] += $folders[$childId]['new'];
            $folders[$id]['inside'] += $folders[$childId]['inside'] + 1;
        }
    };
    $add(0, null, 'Feedback', 0);
    return $folders;
}

/**
 * The way to a folder, from Feedback (id 0) down to the folder itself.
 *
 * @return list<array>
 */
function hbHubFeedbackFolderPath(array $folders, int $folderId): array
{
    $path = [];
    for ($id = $folderId; $id !== null; $id = $folders[$id]['parentId']) {
        array_unshift($path, $folders[$id]);
    }
    return $path;
}

/**
 * Whether $folderId is $insideId or somewhere inside it.
 */
function hbHubFeedbackFolderIsInside(array $folders, int $folderId, int $insideId): bool
{
    return in_array($insideId, array_column(hbHubFeedbackFolderPath($folders, $folderId), 'id'), true);
}

/**
 * A folder's name as typed, tidied: one line, no invisible characters, single spaces. Null when it's empty or longer
 * than HBHUB_FEEDBACK_FOLDER_NAME_MAX.
 */
function hbHubFeedbackFolderName(mixed $name): ?string
{
    $name = is_string($name) ? trim((string) preg_replace(['/[\p{Cc}\p{Cf}]+/u', '/[\s\p{Z}]+/u'], ['', ' '], mb_scrub($name, 'UTF-8'))) : '';
    return $name !== '' && mb_strlen($name) <= HBHUB_FEEDBACK_FOLDER_NAME_MAX ? $name : null;
}

/**
 * Runs $change with every folder locked, as it is right now (hbHubFeedbackFolderTree(), without the counts), and saves
 * what it did when it returns null. Anything else it returns is what went wrong, and nothing is saved. When the database
 * stops it for being in another change's way (a deadlock), it's tried once more.
 *
 * @param callable(array): ?string $change
 */
function hbHubFeedbackFoldersChange(PDO $db, callable $change): ?string
{
    for ($try = 1; ; $try++) {
        $db->beginTransaction();
        try {
            $rows = $db->query('SELECT folderId, folderParentId, folderName FROM `HBHub-FeedbackFolders` ORDER BY folderId FOR UPDATE')->fetchAll();
            $error = $change(hbHubFeedbackFolderTree($rows, []));
            $error === null ? $db->commit() : $db->rollBack();
            return $error;
        } catch (Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            if ($try > 1 || !($e instanceof PDOException) || $e->getCode() !== '40001') {
                throw $e;
            }
        }
    }
}

/**
 * Whether the folder $parentId (0 for the top) already has another folder with that name, whatever the capitals.
 */
function hbHubFeedbackFolderNameTaken(array $folders, int $parentId, string $name, ?int $exceptId = null): bool
{
    foreach ($folders as $folder) {
        if ($folder['parentId'] === $parentId && $folder['id'] !== $exceptId && mb_strtolower($folder['name']) === mb_strtolower($name)) {
            return true;
        }
    }
    return false;
}

/**
 * Makes a folder in $parentId (0 for the top). $newId becomes its id.
 */
function hbHubFeedbackFolderCreate(PDO $db, int $parentId, mixed $name, int $adminId, ?int &$newId = null): ?string
{
    $name = hbHubFeedbackFolderName($name);
    if ($name === null) {
        return 'name';
    }
    return hbHubFeedbackFoldersChange($db, function (array $folders) use ($db, $parentId, $name, $adminId, &$newId): ?string {
        $error = match (true) {
            !isset($folders[$parentId]) => 'gone',
            $folders[$parentId]['depth'] >= HBHUB_FEEDBACK_FOLDER_DEPTH_MAX => 'deep',
            count($folders) - 1 >= HBHUB_FEEDBACK_FOLDERS_MAX => 'many',
            hbHubFeedbackFolderNameTaken($folders, $parentId, $name) => 'taken',
            default => null,
        };
        if ($error === null) {
            $db->prepare('INSERT INTO `HBHub-FeedbackFolders` (folderParentId, folderName, folderCreatedByUserId) VALUES (?, ?, ?)')
                ->execute([$parentId ?: null, $name, $adminId]);
            $newId = (int) $db->lastInsertId();
        }
        return $error;
    });
}

/**
 * Gives a folder another name.
 */
function hbHubFeedbackFolderRename(PDO $db, int $folderId, mixed $name): ?string
{
    $name = hbHubFeedbackFolderName($name);
    if ($name === null) {
        return 'name';
    }
    return hbHubFeedbackFoldersChange($db, function (array $folders) use ($db, $folderId, $name): ?string {
        if ($folderId === 0 || !isset($folders[$folderId])) {
            return 'gone';
        }
        if (hbHubFeedbackFolderNameTaken($folders, $folders[$folderId]['parentId'], $name, $folderId)) {
            return 'taken';
        }
        $db->prepare('UPDATE `HBHub-FeedbackFolders` SET folderName = ? WHERE folderId = ?')->execute([$name, $folderId]);
        return null;
    });
}

/**
 * Moves a folder, with everything in it, into the folder $parentId (0 for the top). Not into itself or a folder inside it.
 */
function hbHubFeedbackFolderMove(PDO $db, int $folderId, int $parentId): ?string
{
    return hbHubFeedbackFoldersChange($db, function (array $folders) use ($db, $folderId, $parentId): ?string {
        if ($folderId === 0 || !isset($folders[$folderId], $folders[$parentId])) {
            return 'gone';
        }
        if (hbHubFeedbackFolderIsInside($folders, $parentId, $folderId)) {
            return 'inside';
        }
        // How many levels the folder is itself, with the ones inside it
        $levels = 1;
        foreach ($folders as $folder) {
            if (hbHubFeedbackFolderIsInside($folders, $folder['id'], $folderId)) {
                $levels = max($levels, $folder['depth'] - $folders[$folderId]['depth'] + 1);
            }
        }
        if ($folders[$parentId]['depth'] + $levels > HBHUB_FEEDBACK_FOLDER_DEPTH_MAX) {
            return 'deep';
        }
        if (hbHubFeedbackFolderNameTaken($folders, $parentId, $folders[$folderId]['name'], $folderId)) {
            return 'taken';
        }
        $db->prepare('UPDATE `HBHub-FeedbackFolders` SET folderParentId = ? WHERE folderId = ?')->execute([$parentId ?: null, $folderId]);
        return null;
    });
}

/**
 * Deletes a folder and the folders inside it, and moves the feedback in them up to the folder it was in. $items and
 * $inside are how much feedback and how many folders the admin was told are in it: when that's no longer right, nothing
 * is deleted ('changed').
 */
function hbHubFeedbackFolderDelete(PDO $db, int $folderId, int $items, int $inside): ?string
{
    return hbHubFeedbackFoldersChange($db, function (array $folders) use ($db, $folderId, $items, $inside): ?string {
        if ($folderId === 0 || !isset($folders[$folderId])) {
            return 'gone';
        }
        $ids = array_values(array_filter(array_keys($folders), fn (int $id): bool => hbHubFeedbackFolderIsInside($folders, $id, $folderId)));
        $marks = implode(', ', array_fill(0, count($ids), '?'));
        // Locked too, so nothing leaves while it's counted. Nothing can come in either: that needs the folder's row.
        $statement = $db->prepare('SELECT feedbackId FROM `HBHub-Feedback` WHERE feedbackFolderId IN (' . $marks . ') FOR UPDATE');
        $statement->execute($ids);
        if (count($statement->fetchAll()) !== $items || $folders[$folderId]['inside'] !== $inside) {
            return 'changed';
        }
        $db->prepare('UPDATE `HBHub-Feedback` SET feedbackFolderId = ? WHERE feedbackFolderId IN (' . $marks . ')')
            ->execute([$folders[$folderId]['parentId'] ?: null, ...$ids]);
        $db->prepare('DELETE FROM `HBHub-FeedbackFolders` WHERE folderId = ?')->execute([$folderId]); // the ones inside go with it
        return null;
    });
}

/**
 * Moves feedback into the folder $folderId (0 for the top). $moved becomes how many weren't already there.
 *
 * @param list<int> $feedbackIds
 */
function hbHubFeedbackMove(PDO $db, array $feedbackIds, int $folderId, int &$moved = 0): ?string
{
    if ($feedbackIds === []) {
        return null;
    }
    return hbHubFeedbackFoldersChange($db, function (array $folders) use ($db, $feedbackIds, $folderId, &$moved): ?string {
        if (!isset($folders[$folderId])) {
            return 'gone';
        }
        $statement = $db->prepare('UPDATE `HBHub-Feedback` SET feedbackFolderId = ?
            WHERE feedbackId IN (' . implode(', ', array_fill(0, count($feedbackIds), '?')) . ')');
        $statement->execute([$folderId ?: null, ...$feedbackIds]);
        $moved = $statement->rowCount(); // only the ones that changed
        return null;
    });
}
