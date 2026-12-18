<?php
// The round's tasks as a card next to the daily chips on the casino home (casino/index.php): its title with the streak in the
// corner across from it, then the tasks themselves, the same view as in the panel under Tasks in the top bar
// (hbHubTasksViewHtml(): the countdown, the streak, the round's meter, a row for each task with its Collect button).
// casino/index.php sets before it:
//   $tasksState   hbHubTasksState() for the user
// tasks.js keeps it up to date from the nav polling ("tasks"), counts down, collects, and swaps in the next round's
// tasks when it starts.
require_once __DIR__ . '/tasks.php';
?>
<section class="card card-game casino-tasks casino-home-tasks" aria-labelledby="casino-tasks-title">
    <?= hbHubTasksViewHtml($tasksState, '<h2 id="casino-tasks-title">Tasks</h2>') ?>
</section>
