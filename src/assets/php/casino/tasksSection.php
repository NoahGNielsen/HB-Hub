<?php
// The round's tasks as a card: its title (with a link to the tasks page on the casino home), then the tasks themselves,
// the same view as in the panel under Tasks in the top bar (hbHubTasksViewHtml(): the countdown, the streak, the
// round's meter, a row for each task with its Collect button). Included by casino/tasks.php (the page) and
// casino/index.php (the box at the top of the casino home), which set before it:
//   $tasksState   hbHubTasksState() for the user
//   $tasksOnHome  true on the casino home: titled "Tasks" with a link to the page, instead of "This round"
// tasks.js keeps it up to date from the nav polling ("tasks"), counts down, collects, and swaps in the next round's
// tasks when it starts.
require_once __DIR__ . '/tasks.php';

$tasksOnHome ??= false;
?>
<section class="casino-card casino-tasks<?= $tasksOnHome ? ' casino-home-tasks' : '' ?>" aria-labelledby="casino-tasks-title">
    <div class="casino-home-section-head">
        <h2 id="casino-tasks-title"><?= $tasksOnHome ? 'Tasks' : 'This round' ?></h2>
        <?php if ($tasksOnHome): ?>
            <a class="casino-btn" href="<?= HBHUB_TASKS_PAGE ?>">Next round &amp; rules</a>
        <?php endif; ?>
    </div>
    <?= hbHubTasksViewHtml($tasksState) ?>
</section>
