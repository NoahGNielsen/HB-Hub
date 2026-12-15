<?php
// The round's tasks as a card at the top of the casino home (casino/index.php): its title with a link to how the tasks
// work in the help docs, then the tasks themselves, the same view as in the panel under Tasks in the top bar
// (hbHubTasksViewHtml(): the countdown, the streak, the round's meter, a row for each task with its Collect button).
// casino/index.php sets before it:
//   $tasksState   hbHubTasksState() for the user
// tasks.js keeps it up to date from the nav polling ("tasks"), counts down, collects, and swaps in the next round's
// tasks when it starts.
require_once __DIR__ . '/tasks.php';
?>
<section class="casino-card casino-tasks casino-home-tasks" aria-labelledby="casino-tasks-title">
    <div class="casino-home-section-head">
        <h2 id="casino-tasks-title">Tasks</h2>
        <a class="casino-btn" href="<?= HBHUB_TASKS_HELP ?>">How it works</a>
    </div>
    <?= hbHubTasksViewHtml($tasksState) ?>
</section>
