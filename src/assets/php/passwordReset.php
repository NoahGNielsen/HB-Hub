<?php
// Password reset. Accounts have no email, so a forgotten password goes through a site admin, who never sees or types
// the new password: Reset password on the user's admin page (admin/user.php) opens a window of
// HBHUB_PASSWORD_RESET_MINUTES (userPasswordResetUntil in HBHub-Users). In that time, typing the name on the login page
// (userMgmt/login.php) asks for a new password instead of the old one, and saving it logs them in.
//
// So the window is short, and the admin page says to only open it when the user is ready: whoever types the name while
// it's open gets to choose the password. Two-factor login still asks for its code after that, though.
// It closes when the new password is saved, when the admin cancels it, when they log in some other way (loginFinish()
// in loginCheckDB.php, with their old password or Discord), and on its own once the time is up.
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/loginLimit.php';

const HBHUB_PASSWORD_RESET_MINUTES = 20;
const HBHUB_PASSWORD_RESET_STATUS_OFFLINE = 2; // userStatus in HBHub-Users: unlocked by a site admin, not logged in since

/**
 * Opens the window (again, from now, if one was open already). Their old password still works until a new one is saved.
 */
function hbHubPasswordResetOpen(PDO $db, int $userId): void
{
    $db->prepare('UPDATE `HBHub-Users` SET userPasswordResetUntil = NOW() + INTERVAL ' . HBHUB_PASSWORD_RESET_MINUTES . ' MINUTE
        WHERE userId = ? AND userStatus IS NOT NULL')
        ->execute([$userId]);
}

/**
 * Closes the window without changing anything else.
 */
function hbHubPasswordResetCancel(PDO $db, int $userId): void
{
    $db->prepare('UPDATE `HBHub-Users` SET userPasswordResetUntil = NULL WHERE userId = ?')->execute([$userId]);
}

/**
 * The account called $name (any case) if it has a window open: ['userId', 'userName', 'minutesLeft'] (rounded up),
 * otherwise null. Null too when the database can't be reached, so the login page just asks for the password.
 */
function hbHubPasswordResetFind(string $name): ?array
{
    if ($name === '' || mb_strlen($name) > 35) { // longer than the userName column, so it can't be anyone
        return null;
    }
    try {
        $statement = hbHubDatabase()->prepare('SELECT userId, userName, TIMESTAMPDIFF(SECOND, NOW(), userPasswordResetUntil) AS secondsLeft
            FROM `HBHub-Users` WHERE userNameLower = ? AND userPasswordResetUntil > NOW() AND userStatus IS NOT NULL');
        $statement->execute([mb_strtolower($name)]);
        $row = $statement->fetch();
    } catch (PDOException $e) {
        error_log('Password reset: could not look up the name: ' . $e->getMessage());
        return null;
    }
    if ($row === false) {
        return null;
    }
    return [
        'userId' => (int) $row['userId'],
        'userName' => $row['userName'],
        'minutesLeft' => max(1, (int) ceil((int) $row['secondsLeft'] / 60)),
    ];
}

/**
 * Saves $password (already checked against the password rules) as the new password of the account called $name, if its
 * window is still open, and closes it. Like the old admin reset, every lock from wrong passwords is lifted and every
 * session is logged out, so whoever might have been in the account is out. Under a row lock, so when two browsers
 * send one at once, only the first counts.
 * Returns 'done', 'expired' (the window closed meanwhile) or 'failed' (the database).
 */
function hbHubPasswordResetFinish(string $name, string $password): string
{
    $db = null;
    try {
        $db = hbHubDatabase();
        $db->beginTransaction();
        $statement = $db->prepare('SELECT userId FROM `HBHub-Users`
            WHERE userNameLower = ? AND userPasswordResetUntil > NOW() AND userStatus IS NOT NULL FOR UPDATE');
        $statement->execute([mb_strtolower($name)]);
        $userId = $statement->fetchColumn();
        if ($userId === false) {
            $db->rollBack();
            return 'expired';
        }
        $userId = (int) $userId;
        $db->prepare('UPDATE `HBHub-Users` SET userPasswordHash = ?, userPasswordResetUntil = NULL,
                userStatus = IF(userStatus = ?, ?, userStatus)
            WHERE userId = ?')
            ->execute([password_hash($password, PASSWORD_DEFAULT), HBHUB_LOGIN_STATUS_LOCKED, HBHUB_PASSWORD_RESET_STATUS_OFFLINE, $userId]);
        hbHubLoginUnlockAll($db, $userId);
        $db->prepare('DELETE FROM `HBHub-Sessions` WHERE userId = ?')->execute([$userId]);
        $db->commit();
    } catch (PDOException $e) {
        if ($db !== null && $db->inTransaction()) {
            $db->rollBack();
        }
        error_log('Password reset: could not save the new password: ' . $e->getMessage());
        return 'failed';
    }
    return 'done';
}
