<?php
// The round's tasks as a card: the title with the countdown to the next round, how many have been collected, a row for
// each task (hbHubTasksRowHtml()) with its progress and Collect button, the bonus for collecting them all and a line
// for what Collect did. Included by casino/tasks.php (the page) and casino/index.php (the box at the top of the casino
// home), which set before it:
//   $tasksState   hbHubTasksState() for the user
//   $tasksOnHome  true on the casino home: titled "Tasks" with a link to the page, instead of "This round"
// tasks.js keeps it up to date from the nav polling ("tasks"), counts down, collects, and swaps in the next round's
// tasks when it starts (from the empty row in the <template>).
require_once __DIR__ . '/tasks.php';

$tasksOnHome ??= false;
$tasksTotal = count($tasksState['tasks']);
$tasksCollected = count(array_filter($tasksState['tasks'], fn (array $task): bool => $task['collected']));
?>
<section class="casino-card casino-tasks<?= $tasksOnHome ? ' casino-home-tasks' : '' ?>" aria-labelledby="casino-tasks-title"
         data-tasks data-round="<?= $tasksState['round'] ?>" data-seconds="<?= $tasksState['seconds'] ?>">
    <div class="casino-home-section-head">
        <div>
            <h2 id="casino-tasks-title"><?= $tasksOnHome ? 'Tasks' : 'This round' ?></h2>
            <p class="casino-hint casino-tasks-timer" role="timer" data-tasks-timer>New tasks in <?= hbHubTasksCountdown($tasksState['seconds']) ?></p>
        </div>
        <?php if ($tasksOnHome): ?>
            <a class="casino-btn" href="<?= HBHUB_TASKS_PAGE ?>">Next round &amp; rules</a>
        <?php else: ?>
            <div class="casino-home-progress">
                <progress max="<?= $tasksTotal ?>" value="<?= $tasksCollected ?>" aria-labelledby="casino-tasks-progress" data-tasks-progress></progress>
                <p id="casino-tasks-progress"><span data-tasks-progress-text><?= $tasksCollected ?></span> of <span data-tasks-total><?= $tasksTotal ?></span> collected</p>
            </div>
        <?php endif; ?>
    </div>
    <ol class="casino-task-list" data-tasks-list>
        <?php foreach ($tasksState['tasks'] as $tasksTask): ?>
            <?= hbHubTasksRowHtml($tasksTask) ?>
        <?php endforeach; ?>
    </ol>
    <template data-tasks-template><?= hbHubTasksRowHtml(null) ?></template>
    <p class="casino-tasks-bonus<?= $tasksState['bonus']['collected'] ? ' is-collected' : '' ?>" data-tasks-bonus>
        <img class="casino-tasks-bonus-icon" src="/assets/images/icons/chip.svg" alt="">
        <span data-tasks-bonus-text><?= $tasksState['bonus']['collected']
            ? 'All done! You got the +' . number_format($tasksState['bonus']['chips']) . ' extra chips.'
            : 'Collect all ' . $tasksTotal . ' for +' . number_format($tasksState['bonus']['chips']) . ' extra chips.' ?></span>
    </p>
    <p class="casino-tasks-message" role="status" data-tasks-message></p>
</section>
