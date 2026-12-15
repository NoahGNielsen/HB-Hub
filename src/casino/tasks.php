<?php
// The 3-hour tasks (assets/php/casino/tasks.php): this round's tasks with their progress and Collect buttons (the same
// card as the box at the top of the casino home, casino/tasksSection.php), the next round's tasks, and how it works.
// Linked from the panel under Tasks in the top bar (navPanel.php), which shows the same tasks on every page.
// tasks.js keeps the card up to date from the nav polling and swaps in the next round's tasks when it starts.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/access.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/tasks.php';
hbHubCasinoPage($hbHubUser); // blocked in settings, or not open yet

$db = hbHubDatabase();
$tasksState = hbHubTasksState($db, $hbHubUser);
$navCasinoChips = hbHubCasinoWallet($db, (int) $hbHubUser['userId'])['chips']; // the chip count in the top bar (navPanel.php)
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/casino.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/casino.css') ?>">
    <title>Tasks - HB Hub</title>
    <meta name="robots" content="noindex">
    <meta name="description" content="The 3-hour tasks in the HB Hub casino">
</head>
<body>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/navPanel.php'; ?>
    <main class="casino casino-tasks-page">
        <a class="casino-back" href="/casino/">&larr; Casino</a>
        <h1>Tasks</h1>
        <p class="casino-intro">
            Every 3 hours there are new tasks: one in the casino, one game to play on your own, one to play with others
            and one in the chat. Everyone gets the same ones, so you won't be the only one looking for a game.
        </p>

        <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/casino/tasksSection.php'; ?>

        <section class="casino-card casino-tasks-next" aria-labelledby="casino-tasks-next-title">
            <h2 id="casino-tasks-next-title">Next round</h2>
            <p class="casino-hint">These come when the countdown above runs out.</p>
            <ul class="casino-tasks-next-list" data-tasks-next>
                <?php foreach ($tasksState['next'] as $tasksNext): ?>
                    <li class="tasks-next is-<?= $tasksNext['kind'] ?>">
                        <span class="tasks-task-kind"><?= htmlspecialchars($tasksNext['kindName']) ?></span>
                        <span><?= htmlspecialchars($tasksNext['title']) ?></span>
                    </li>
                <?php endforeach; ?>
            </ul>
        </section>

        <section class="casino-card casino-rules" aria-labelledby="casino-tasks-how">
            <h2 id="casino-tasks-how">How it works</h2>
            <ul class="casino-rule-list">
                <li>New rounds start at midnight, 3, 6, 9 AM, noon, 3, 6 and 9 PM (Danish time).</li>
                <li>Only what you do during a round counts for its tasks, and a task has to be collected before the round ends.</li>
                <li>Collect all of a round's tasks for <?= number_format(HBHUB_TASKS_BONUS_CHIPS) ?> extra chips on top.</li>
                <li>
                    Your streak is how many days in a row you've collected every task of at least one round. One round a
                    day keeps it going, so there's no need to stay up for the night rounds.
                </li>
                <li>
                    Like the daily chips, tasks are once per person: when another of your accounts has collected a task,
                    this one gets <?= HBHUB_CASINO_DAILY_ALT_PERCENT ?>% of it.
                </li>
                <li>Games you leave, give up straight away or finish too fast to be real don't count.</li>
                <li>Chips from tasks don't count as winnings on the leaderboards.</li>
            </ul>
        </section>
    </main>
    <?php include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
