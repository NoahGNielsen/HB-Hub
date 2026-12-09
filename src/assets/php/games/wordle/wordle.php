<?php
// Wordle, the daily word game: guess the day's five-letter word in six tries, in English or Danish. Everyone gets
// the same two words each day (one per language), picked at random from words/<language>-answers.txt the first time
// someone asks for that day's word, and stored in HBHub-WordleWords so it stays the same all day. A word isn't picked
// again until every other one has been used (and then only after HBHUB_WORDLE_REPEAT_DAYS).
// Each user plays each language once a day: one row in HBHub-WordleGames per user, language and day, made by their
// first guess, with the guesses so far ("crane,slate") and how it's going (gameResult). The guesses are checked here,
// so the browser never knows the word until the game is over (hbHubWordleView()).
// A day is a day in Denmark: the new words come at midnight there. A game that isn't won by the end of its day counts
// as lost, so giving up halfway doesn't save a streak or the win %.
// On top of that, anyone can play random words: as many as they like, each one picked just for them and not counted
// anywhere (see "Random words" below).
// Used by games/wordle/ (the page), games/wordle/guess (the JSON the page sends guesses to) and games/wordle/leaderboard,
// and by the guest version at /play/wordle (guestGames/wordle/), where a visitor without an account plays the same
// words: their game is only kept in their own browser (see "Guests" at the bottom).
require_once __DIR__ . '/../../database.php';
require_once __DIR__ . '/../../userSettings.php'; // whether a new game counts on the leaderboard
require_once __DIR__ . '/../../guestGames/guestGames.php';

const HBHUB_WORDLE_LANGUAGES = ['en' => 'English', 'da' => 'Danish']; // wordLanguage / gameLanguage
const HBHUB_WORDLE_LANGUAGE_NAMES = ['en' => 'English', 'da' => 'Dansk']; // what each one is called on its own tab
const HBHUB_WORDLE_ALPHABETS = ['en' => 'abcdefghijklmnopqrstuvwxyz', 'da' => 'abcdefghijklmnopqrstuvwxyzæøå'];
const HBHUB_WORDLE_KEYBOARDS = [ // the on-screen keyboard's rows of letters, like the language's own keyboard
    'en' => ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
    'da' => ['qwertyuiopå', 'asdfghjklæø', 'zxcvbnm'],
];
const HBHUB_WORDLE_LENGTH = 5;
const HBHUB_WORDLE_TRIES = 6;
const HBHUB_WORDLE_TIME_ZONE = 'Europe/Copenhagen';
const HBHUB_WORDLE_REPEAT_DAYS = 365;

const HBHUB_WORDLE_PLAYING = 0; // gameResult in HBHub-WordleGames
const HBHUB_WORDLE_WON = 1;
const HBHUB_WORDLE_LOST = 2;

/**
 * Today's date in Denmark, like 2026-10-19: which words are being played.
 */
function hbHubWordleToday(): string
{
    return (new DateTimeImmutable('now', new DateTimeZone(HBHUB_WORDLE_TIME_ZONE)))->format('Y-m-d');
}

/**
 * When the next words come (midnight in Denmark), in Unix milliseconds, for the countdown on the page.
 */
function hbHubWordleNextWordAt(): int
{
    return (new DateTimeImmutable('tomorrow', new DateTimeZone(HBHUB_WORDLE_TIME_ZONE)))->getTimestamp() * 1000;
}

/**
 * A date like 2026-10-19 as a number that goes up by one a day, to tell whether two days follow each other.
 */
function hbHubWordleDayNumber(string $date): int
{
    return intdiv((new DateTimeImmutable($date, new DateTimeZone('UTC')))->getTimestamp(), 86400);
}

/**
 * A word list from words/: 'answers' (the daily words) or 'words' (everything that can be guessed), skipping the
 * # comments at the top. Read once per request. Lines are trimmed, so the lists work with Windows line endings too.
 *
 * @return string[]
 */
function hbHubWordleWords(string $language, string $list): array
{
    static $lists = [];
    return $lists[$language . $list] ??= array_values(array_filter(
        array_map('trim', file(__DIR__ . '/words/' . $language . '-' . $list . '.txt', FILE_IGNORE_NEW_LINES)),
        static fn (string $line): bool => $line !== '' && !str_starts_with($line, '#'),
    ));
}

/**
 * Whether a (clean, see hbHubWordleCleanGuess()) guess is a real word in the language.
 */
function hbHubWordleIsWord(string $language, string $word): bool
{
    static $words = [];
    $words[$language] ??= array_flip(hbHubWordleWords($language, 'words'));
    return isset($words[$language][$word]);
}

/**
 * A guess as it's stored: lowercase, or null when it isn't five letters of the language's alphabet.
 */
function hbHubWordleCleanGuess(string $language, mixed $word): ?string
{
    if (!is_string($word)) {
        return null;
    }
    $word = mb_strtolower(trim($word));
    $letters = mb_str_split($word);
    if (count($letters) !== HBHUB_WORDLE_LENGTH) {
        return null;
    }
    foreach ($letters as $letter) {
        if (!str_contains(HBHUB_WORDLE_ALPHABETS[$language], $letter)) {
            return null;
        }
    }
    return $word;
}

/**
 * The word for the language on a day (normally today), picking it first if nobody has asked for it yet. Two requests
 * picking at once is fine: only the first one's word is stored (INSERT IGNORE), and both read that one back.
 */
function hbHubWordleDailyWord(PDO $db, string $language, string $date): string
{
    $select = $db->prepare('SELECT wordText FROM `HBHub-WordleWords` WHERE wordLanguage = ? AND wordDate = ?');
    $select->execute([$language, $date]);
    $word = $select->fetchColumn();
    if ($word !== false) {
        return $word;
    }

    // The words that haven't been used yet. Once they all have, the ones not used for a year, and failing that, any.
    $statement = $db->prepare('SELECT wordText, MAX(wordDate) AS lastUsed FROM `HBHub-WordleWords` WHERE wordLanguage = ? GROUP BY wordText');
    $statement->execute([$language]);
    $lastUsed = array_column($statement->fetchAll(), 'lastUsed', 'wordText');
    $answers = hbHubWordleWords($language, 'answers');
    $repeatFrom = (new DateTimeImmutable($date))->modify('-' . HBHUB_WORDLE_REPEAT_DAYS . ' days')->format('Y-m-d');
    $candidates = array_values(array_filter($answers, static fn (string $answer): bool => !isset($lastUsed[$answer])))
        ?: array_values(array_filter($answers, static fn (string $answer): bool => $lastUsed[$answer] < $repeatFrom))
        ?: $answers;

    $db->prepare('INSERT IGNORE INTO `HBHub-WordleWords` (wordLanguage, wordDate, wordText) VALUES (?, ?, ?)')
        ->execute([$language, $date, $candidates[random_int(0, count($candidates) - 1)]]);
    $select->execute([$language, $date]);
    return $select->fetchColumn();
}

/**
 * How each letter of a guess did: 'correct' (right letter, right place), 'present' (in the word, elsewhere) or
 * 'absent'. A letter is only 'present' as many times as the word has it left over, like in Wordle: guessing "speed"
 * for "abide" makes the first e 'present' and the second one 'absent', as "abide" only has one.
 *
 * @return string[]
 */
function hbHubWordleScore(string $guess, string $answer): array
{
    $guessLetters = mb_str_split($guess);
    $answerLetters = mb_str_split($answer);
    $score = array_fill(0, count($guessLetters), 'absent');
    $leftOver = []; // letter => how many of it in the word aren't matched yet

    foreach ($guessLetters as $index => $letter) {
        if ($letter === $answerLetters[$index]) {
            $score[$index] = 'correct';
        } else {
            $leftOver[$answerLetters[$index]] = ($leftOver[$answerLetters[$index]] ?? 0) + 1;
        }
    }
    foreach ($guessLetters as $index => $letter) {
        if ($score[$index] !== 'correct' && ($leftOver[$letter] ?? 0) > 0) {
            $score[$index] = 'present';
            $leftOver[$letter]--;
        }
    }
    return $score;
}

/**
 * Whether a game with these guesses is won (the last one was the word), lost (all tries used) or still going.
 *
 * @param string[] $guesses
 */
function hbHubWordleResult(array $guesses, string $answer): int
{
    return match (true) {
        $guesses !== [] && end($guesses) === $answer => HBHUB_WORDLE_WON,
        count($guesses) >= HBHUB_WORDLE_TRIES => HBHUB_WORDLE_LOST,
        default => HBHUB_WORDLE_PLAYING,
    };
}

/**
 * The user's game for a language and day, or null before their first guess: ['guesses' => string[], 'result' => int].
 */
function hbHubWordleGame(PDO $db, int $userId, string $language, string $date, bool $lock = false): ?array
{
    $statement = $db->prepare('SELECT gameGuesses, gameResult FROM `HBHub-WordleGames` WHERE userId = ? AND gameLanguage = ? AND gameDate = ?'
        . ($lock ? ' FOR UPDATE' : ''));
    $statement->execute([$userId, $language, $date]);
    $row = $statement->fetch();
    return $row === false ? null : [
        'guesses' => $row['gameGuesses'] === '' ? [] : explode(',', $row['gameGuesses']),
        'result' => (int) $row['gameResult'],
    ];
}

/**
 * Makes a guess in the user's game of today in the language. Returns null when it counted, or why it didn't:
 * 'notWord' (not five letters, or not in the word list - nothing is stored then), 'finished' (the game is already
 * won or lost) or 'stale' (the guess was made on an older view of the game, like a double click or another tab: $turn
 * is how many guesses the page had shown).
 */
function hbHubWordleGuess(PDO $db, int $userId, string $language, mixed $word, mixed $turn): ?string
{
    $guess = hbHubWordleCleanGuess($language, $word);
    if ($guess === null || !hbHubWordleIsWord($language, $guess)) {
        return 'notWord';
    }
    $date = hbHubWordleToday();
    $answer = hbHubWordleDailyWord($db, $language, $date);

    $db->beginTransaction();
    try {
        $db->prepare('INSERT IGNORE INTO `HBHub-WordleGames` (userId, gameLanguage, gameDate, gameGuesses, gameResult, gameLeaderboard, gameStartTimestamp)
            VALUES (?, ?, ?, \'\', ?, ?, UTC_TIMESTAMP())')->execute([$userId, $language, $date, HBHUB_WORDLE_PLAYING, hbHubLeaderboardsFlag($db, $userId)]);
        $game = hbHubWordleGame($db, $userId, $language, $date, true);

        $error = match (true) {
            $game['result'] !== HBHUB_WORDLE_PLAYING => 'finished',
            !is_string($turn) || $turn !== (string) count($game['guesses']) => 'stale',
            default => null,
        };
        if ($error !== null) {
            $db->rollBack(); // also takes back the row made above, so a game always has at least one guess
            return $error;
        }

        $game['guesses'][] = $guess;
        $result = hbHubWordleResult($game['guesses'], $answer);
        $db->prepare('UPDATE `HBHub-WordleGames` SET gameGuesses = ?, gameResult = ?,
                gameEndTimestamp = IF(? = ?, NULL, UTC_TIMESTAMP())
            WHERE userId = ? AND gameLanguage = ? AND gameDate = ?')
            ->execute([implode(',', $game['guesses']), $result, $result, HBHUB_WORDLE_PLAYING, $userId, $language, $date]);
        $db->commit();
        return null;
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}
/**
 * The game as the page shows it: every guess with how its letters did, 'playing', 'won' or 'lost', and the word,
 * but only once the game is over.
 */
function hbHubWordleView(?array $game, string $answer): array
{
    $result = $game['result'] ?? HBHUB_WORDLE_PLAYING;
    return [
        'guesses' => array_map(static fn (string $guess): array => [
            'word' => $guess,
            'score' => hbHubWordleScore($guess, $answer),
        ], $game['guesses'] ?? []),
        'result' => match ($result) {
            HBHUB_WORDLE_WON => 'won',
            HBHUB_WORDLE_LOST => 'lost',
            default => 'playing',
        },
        'answer' => $result !== HBHUB_WORDLE_PLAYING ? $answer : null,
    ];
}

/**
 * The SQL condition for the games that count in stats: finished ones, and ones from before today (not won in time,
 * so lost). Today's game counts once it's over. Takes today's date as its one parameter.
 */
const HBHUB_WORDLE_COUNTED_SQL = '(g.gameResult <> ' . HBHUB_WORDLE_PLAYING . ' OR g.gameDate < ?)';

/**
 * Stats from one user's counted games in one language, oldest first (['date' => 'Y-m-d', 'won' => bool,
 * 'guesses' => int] each): how many played and won, the win % (null before any), the average number of guesses in a
 * win (null before any), how many wins took 1 to 6 guesses, and the streaks of days in a row won.
 * The current streak is still going when the last win was today or yesterday (today's word may just not be done yet),
 * and ends with a loss or a day without a win.
 */
function hbHubWordleStats(array $games, string $today): array
{
    $stats = ['played' => count($games), 'wins' => 0, 'winRate' => null, 'averageGuesses' => null,
        'distribution' => array_fill(1, HBHUB_WORDLE_TRIES, 0), 'currentStreak' => 0, 'longestStreak' => 0];
    $run = 0;
    $lastWinDay = null;
    foreach ($games as $game) {
        if (!$game['won']) {
            $run = 0;
            $lastWinDay = null;
            continue;
        }
        $day = hbHubWordleDayNumber($game['date']);
        $run = $lastWinDay === $day - 1 ? $run + 1 : 1;
        $lastWinDay = $day;
        $stats['longestStreak'] = max($stats['longestStreak'], $run);
        $stats['wins']++;
        $stats['distribution'][$game['guesses']]++;
    }

    if ($lastWinDay !== null && $lastWinDay >= hbHubWordleDayNumber($today) - 1) {
        $stats['currentStreak'] = $run;
    }
    if ($stats['played'] > 0) {
        $stats['winRate'] = $stats['wins'] / $stats['played'];
    }
    if ($stats['wins'] > 0) {
        $guesses = 0;
        foreach ($stats['distribution'] as $tries => $count) {
            $guesses += $tries * $count;
        }
        $stats['averageGuesses'] = $guesses / $stats['wins'];
    }
    return $stats;
}

/**
 * A games row from the database, as hbHubWordleStats() takes it.
 */
function hbHubWordleStatsGame(array $row): array
{
    return [
        'date' => $row['gameDate'],
        'won' => (int) $row['gameResult'] === HBHUB_WORDLE_WON,
        'guesses' => substr_count($row['gameGuesses'], ',') + 1,
    ];
}

/**
 * The user's own stats in a language (hbHubWordleStats()), for the page.
 */
function hbHubWordleUserStats(PDO $db, int $userId, string $language): array
{
    $today = hbHubWordleToday();
    $statement = $db->prepare('SELECT g.gameDate, g.gameResult, g.gameGuesses FROM `HBHub-WordleGames` g
        WHERE g.userId = ? AND g.gameLanguage = ? AND ' . HBHUB_WORDLE_COUNTED_SQL . ' ORDER BY g.gameDate');
    $statement->execute([$userId, $language, $today]);
    return hbHubWordleStats(array_map('hbHubWordleStatsGame', $statement->fetchAll()), $today);
}

// ----- Random words (?mode=random on the page). Besides the daily word, anyone can play as many extra words as they
// like, each one picked at random just for them from the same answers list, so two people almost never get the same
// one and nobody can spoil it. They don't count in stats, streaks or the leaderboard. A member has one random game per
// language in HBHub-WordleRandomGames (made when they open the page), written over by the next one once it's over.
// They only open once the day's word in that language is over (won or lost), so nobody plays random words instead
// of the daily one (hbHubWordleDailyDone(), and for guests hbHubWordleGuestDailyDone()).

/**
 * Whether the user has finished (won or lost) today's word in the language, which random words in it wait for.
 */
function hbHubWordleDailyDone(PDO $db, int $userId, string $language): bool
{
    return (hbHubWordleGame($db, $userId, $language, hbHubWordleToday())['result'] ?? HBHUB_WORDLE_PLAYING) !== HBHUB_WORDLE_PLAYING;
}

/**
 * A random answer for one player: any from the answers list but today's daily word (so it can't spoil that) and
 * $not (the word they just had).
 */
function hbHubWordleRandomWord(PDO $db, string $language, ?string $not = null): string
{
    $skip = [hbHubWordleDailyWord($db, $language, hbHubWordleToday()), $not];
    $answers = array_values(array_filter(hbHubWordleWords($language, 'answers'),
        static fn (string $answer): bool => !in_array($answer, $skip, true)));
    return $answers[random_int(0, count($answers) - 1)];
}

/**
 * The user's random game in a language: ['word' => string, 'guesses' => string[], 'result' => int], or null before
 * their first one.
 */
function hbHubWordleRandomGame(PDO $db, int $userId, string $language, bool $lock = false): ?array
{
    $statement = $db->prepare('SELECT gameWord, gameGuesses, gameResult FROM `HBHub-WordleRandomGames` WHERE userId = ? AND gameLanguage = ?'
        . ($lock ? ' FOR UPDATE' : ''));
    $statement->execute([$userId, $language]);
    $row = $statement->fetch();
    return $row === false ? null : [
        'word' => $row['gameWord'],
        'guesses' => $row['gameGuesses'] === '' ? [] : explode(',', $row['gameGuesses']),
        'result' => (int) $row['gameResult'],
    ];
}

/**
 * Gives the user a new random word in the language, but only when they have none yet or theirs is over: a double
 * click or a second tab asking for one while a word is being played just gets that word. Returns the game as it is
 * after (hbHubWordleRandomGame()).
 */
function hbHubWordleRandomNew(PDO $db, int $userId, string $language): array
{
    $db->beginTransaction();
    try {
        $game = hbHubWordleRandomGame($db, $userId, $language, true);
        if ($game === null || $game['result'] !== HBHUB_WORDLE_PLAYING) {
            $game = ['word' => hbHubWordleRandomWord($db, $language, $game['word'] ?? null), 'guesses' => [], 'result' => HBHUB_WORDLE_PLAYING];
            $db->prepare('INSERT INTO `HBHub-WordleRandomGames` (userId, gameLanguage, gameWord, gameGuesses, gameResult, gameStartTimestamp, gameEndTimestamp)
                    VALUES (?, ?, ?, \'\', ?, UTC_TIMESTAMP(), NULL)
                ON DUPLICATE KEY UPDATE gameWord = VALUES(gameWord), gameGuesses = \'\', gameResult = VALUES(gameResult),
                    gameStartTimestamp = UTC_TIMESTAMP(), gameEndTimestamp = NULL')
                ->execute([$userId, $language, $game['word'], HBHUB_WORDLE_PLAYING]);
        }
        $db->commit();
        return $game;
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

/**
 * Makes a guess in the user's random game in the language, like hbHubWordleGuess() does in the daily one, with the
 * same answers: null when it counted, or 'notWord', 'finished' or 'stale'. Without a random game yet, it starts one.
 */
function hbHubWordleRandomGuess(PDO $db, int $userId, string $language, mixed $word, mixed $turn): ?string
{
    $guess = hbHubWordleCleanGuess($language, $word);
    if ($guess === null || !hbHubWordleIsWord($language, $guess)) {
        return 'notWord';
    }
    if (hbHubWordleRandomGame($db, $userId, $language) === null) {
        hbHubWordleRandomNew($db, $userId, $language);
    }

    $db->beginTransaction();
    try {
        $game = hbHubWordleRandomGame($db, $userId, $language, true);
        $error = match (true) {
            $game['result'] !== HBHUB_WORDLE_PLAYING => 'finished',
            !is_string($turn) || $turn !== (string) count($game['guesses']) => 'stale',
            default => null,
        };
        if ($error !== null) {
            $db->rollBack();
            return $error;
        }

        $game['guesses'][] = $guess;
        $result = hbHubWordleResult($game['guesses'], $game['word']);
        $db->prepare('UPDATE `HBHub-WordleRandomGames` SET gameGuesses = ?, gameResult = ?,
                gameEndTimestamp = IF(? = ?, NULL, UTC_TIMESTAMP())
            WHERE userId = ? AND gameLanguage = ?')
            ->execute([implode(',', $game['guesses']), $result, $result, HBHUB_WORDLE_PLAYING, $userId, $language]);
        $db->commit();
        return null;
    } catch (Throwable $e) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $e;
    }
}

// ----- Guests (/play/wordle, see assets/php/guestGames/guestGames.php). A guest's game of the day is a sealed token
// in their browser, ['lang' => 'en', 'date' => '2026-10-19', 'guesses' => ['crane', ...]], played by the same rules
// as above. They only get today's games: no stats or streaks, which need an account.

/**
 * The guesses in a guest's token, when it's for that language and day. Otherwise none, so a new game: a token from
 * yesterday, the other language or that's been changed is just ignored.
 *
 * @return string[]
 */
function hbHubWordleGuestGuesses(mixed $token, string $language, string $date): array
{
    $game = hbHubGuestOpen('wordle', $token);
    if ($game === null || ($game['lang'] ?? null) !== $language || ($game['date'] ?? null) !== $date || !is_array($game['guesses'] ?? null)) {
        return [];
    }
    return array_slice(array_values(array_filter($game['guesses'], 'is_string')), 0, HBHUB_WORDLE_TRIES);
}

/**
 * A guest's game as a token for their browser to keep.
 *
 * @param string[] $guesses
 */
function hbHubWordleGuestToken(string $language, string $date, array $guesses): string
{
    return hbHubGuestSeal('wordle', ['lang' => $language, 'date' => $date, 'guesses' => $guesses]);
}

/**
 * Whether a guest has finished (won or lost) today's word in the language, from their daily tokens (language =>
 * token), which their random words in it wait for like a member's (hbHubWordleDailyDone()).
 */
function hbHubWordleGuestDailyDone(PDO $db, array $tokens, string $language): bool
{
    $date = hbHubWordleToday();
    $guesses = hbHubWordleGuestGuesses($tokens[$language] ?? null, $language, $date);
    return $guesses !== [] && hbHubWordleResult($guesses, hbHubWordleDailyWord($db, $language, $date)) !== HBHUB_WORDLE_PLAYING;
}

/**
 * A guest's random game (see "Random words" above) from its token, ['word' => ..., 'guesses' => [...]], or a new one
 * when the token is missing, broken or for the other language. Its own kind of token ('wordleRandom'), so it can never
 * pass for a daily game or be brought over to an account.
 */
function hbHubWordleGuestRandomGame(PDO $db, mixed $token, string $language): array
{
    $game = hbHubGuestOpen('wordleRandom', $token);
    if ($game === null || ($game['lang'] ?? null) !== $language || !is_string($game['word'] ?? null)
        || !in_array($game['word'], hbHubWordleWords($language, 'answers'), true) || !is_array($game['guesses'] ?? null)) {
        return ['word' => hbHubWordleRandomWord($db, $language), 'guesses' => []];
    }
    return ['word' => $game['word'], 'guesses' => array_slice(array_values(array_filter($game['guesses'], 'is_string')), 0, HBHUB_WORDLE_TRIES)];
}

/**
 * A guest's random game as a token for their browser to keep.
 */
function hbHubWordleGuestRandomToken(string $language, array $game): string
{
    return hbHubGuestSeal('wordleRandom', ['lang' => $language, 'word' => $game['word'], 'guesses' => $game['guesses']]);
}

/**
 * Brings a guest's games of today over to the user's account, after they logged in or signed up from /play/wordle:
 * each token in $tokens (language => token) with a guess in today's game, into a language the user hasn't started
 * today. A game the user already has is never written over. Returns the languages that were brought over.
 *
 * @return string[]
 */
function hbHubWordleImport(PDO $db, int $userId, array $tokens): array
{
    $date = hbHubWordleToday();
    $imported = [];
    foreach (array_keys(HBHUB_WORDLE_LANGUAGES) as $language) {
        $guesses = hbHubWordleGuestGuesses($tokens[$language] ?? null, $language, $date);
        if ($guesses === []) {
            continue;
        }
        $result = hbHubWordleResult($guesses, hbHubWordleDailyWord($db, $language, $date));
        $statement = $db->prepare('INSERT IGNORE INTO `HBHub-WordleGames` (userId, gameLanguage, gameDate, gameGuesses, gameResult,
                gameLeaderboard, gameStartTimestamp, gameEndTimestamp)
            VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), IF(? = ?, NULL, UTC_TIMESTAMP()))');
        $statement->execute([$userId, $language, $date, implode(',', $guesses), $result, hbHubLeaderboardsFlag($db, $userId),
            $result, HBHUB_WORDLE_PLAYING]);
        if ($statement->rowCount() > 0) {
            $imported[] = $language;
        }
    }
    return $imported;
}
