<?php
// Slope's games, kept on the server for the leaderboard and the admin panel's Overview. The game itself is Slope's own
// Unity WebGL build (assets/games/slopeGame/), which we can't change or replay, so unlike Snake and Tetris the server can't
// check a score: it takes the number the page sends, and only throws out the ones that can't be real.
//
// How the page gets the score (assets/js/slope.js): the build calls window.LoadAd() every time the ball dies (a hook
// for Y8's ads, which we fill in), and saves Unity's PlayerPrefs straight after, with that game's score in
// "IdNetApi.CurrentScore..." (it writes them to IndexedDB, which slope.js watches). So after each death the page sends
// the score here.
//
// How a game goes (games/slope/move, the JSON):
// - The Slope page makes the next game when it's opened (hbHubSlopeNew()), and the answer to each finished game makes
//   the one after it. A game is one row in HBHub-SlopeGames, its gameCreatedTimestamp when the page was opened or
//   the last game ended.
// - When the ball dies, the page sends the score (hbHubSlopeFinish()). The id means a score sent twice counts once.
//
// What's checked (and it's only the obvious):
// - A game reported less than HBHUB_SLOPE_MIN_MS after its row was made, or with more than
//   HBHUB_SLOPE_POINTS_PER_SECOND points for every second since then (+ HBHUB_SLOPE_POINTS_FREE), ends as "too fast":
//   it counts as played, but its score doesn't go on the leaderboard. The time since the row was made includes the
//   menus and the game-over screen, so it's always more than the game itself took, and the limit is far above what
//   anyone scores (untuned: no real games to go by yet).
// Anyone who sends a believable number from the console still gets it on the leaderboard. The owner knows and took
// that risk; the terms say a score got by cheating can be removed.
//
// Opening the page deletes the user's games that were made but never reported (they don't count as played), so there
// are only ever the games played and the one waiting. A second tab's waiting game goes with it, and that tab's next
// score is lost (the page then asks for a new game and carries on).
// Used by games/slope/move, games/slope/index (the next game), games/slope/leaderboard and the Games home's best score
// (assets/php/games/home.php).
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../userSettings.php'; // whether a new game counts on the leaderboard

const HBHUB_SLOPE_PLAYING = 0; // gameResult in HBHub-SlopeGames: made, waiting for the ball to die
const HBHUB_SLOPE_FINISHED = 1; // died, the score taken: on the leaderboard
const HBHUB_SLOPE_TOO_FAST = 2; // more points than the time allows, or reported too soon: counts as played only

const HBHUB_SLOPE_MIN_MS = 2000; // a game can't be over sooner than this after its row was made
const HBHUB_SLOPE_POINTS_PER_SECOND = 10; // the most points a second (see above)
const HBHUB_SLOPE_POINTS_FREE = 20; // points allowed on top, whatever the time
const HBHUB_SLOPE_MAX_SCORE = 1000000; // more than anyone scores, so the number fits in gameScore

/**
 * Makes the user's next game, and deletes the ones they never reported (see the top of the file). Returns
 * ['game' => id].
 */
function hbHubSlopeNew(PDO $db, int $userId, bool $deleteWaiting = true): array
{
    if ($deleteWaiting) {
        $db->prepare('DELETE FROM `HBHub-SlopeGames` WHERE userId = ? AND gameResult = ?')
            ->execute([$userId, HBHUB_SLOPE_PLAYING]);
    }
    $db->prepare('INSERT INTO `HBHub-SlopeGames` (userId, gameResult, gameLeaderboard, gameCreatedTimestamp) VALUES (?, ?, ?, UTC_TIMESTAMP(3))')
        ->execute([$userId, HBHUB_SLOPE_PLAYING, hbHubLeaderboardsFlag($db, $userId)]);
    return ['game' => (int) $db->lastInsertId()];
}

/**
 * The user's best score, from the games that count (for the Games home). 0 before their first.
 */
function hbHubSlopeBest(PDO $db, int $userId): int
{
    $statement = $db->prepare('SELECT COALESCE(MAX(gameScore), 0) FROM `HBHub-SlopeGames` WHERE userId = ? AND gameResult = ?');
    $statement->execute([$userId, HBHUB_SLOPE_FINISHED]);
    return (int) $statement->fetchColumn();
}

/**
 * The ball died in the user's game $gameId with $score points. Saves it as finished, or as too fast (see the top of
 * the file), and makes the next game. Returns ['game' => id, 'result' => 1 or 2, 'score' => points,
 * 'next' => ['game' => id]], or 'badRequest' (no score), 'notFound' (not the user's game, or deleted as another tab
 * opened the page) or 'gameOver' (reported already).
 */
function hbHubSlopeFinish(PDO $db, int $userId, int $gameId, mixed $score): array|string
{
    $score = filter_var($score, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => HBHUB_SLOPE_MAX_SCORE]]);
    if ($score === false) {
        return 'badRequest';
    }

    $db->beginTransaction();
    try {
        $statement = $db->prepare('SELECT gameResult, TIMESTAMPDIFF(MICROSECOND, gameCreatedTimestamp, UTC_TIMESTAMP(3)) DIV 1000 AS elapsedMs
            FROM `HBHub-SlopeGames` WHERE gameId = ? AND userId = ? FOR UPDATE');
        $statement->execute([$gameId, $userId]);
        $game = $statement->fetch();
        if ($game === false || (int) $game['gameResult'] !== HBHUB_SLOPE_PLAYING) {
            $db->rollBack();
            return $game === false ? 'notFound' : 'gameOver';
        }

        $ms = max(0, (int) $game['elapsedMs']);
        $possible = $ms >= HBHUB_SLOPE_MIN_MS
            && $score <= HBHUB_SLOPE_POINTS_FREE + intdiv($ms * HBHUB_SLOPE_POINTS_PER_SECOND, 1000);
        $result = $possible ? HBHUB_SLOPE_FINISHED : HBHUB_SLOPE_TOO_FAST;
        $db->prepare('UPDATE `HBHub-SlopeGames` SET gameResult = ?, gameScore = ?, gameMs = ?, gameEndTimestamp = UTC_TIMESTAMP(3)
            WHERE gameId = ?')
            ->execute([$result, $score, min($ms, 4294967295), $gameId]);
        // Another tab's waiting game stays: only opening the page clears them
        $next = hbHubSlopeNew($db, $userId, false);
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
    return ['game' => $gameId, 'result' => $result, 'score' => $score, 'next' => $next];
}
