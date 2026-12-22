<?php
// A round of Tetris Climb: who's in it, the server's copy of everyone's well, the rubble between them, who's out, and
// who got the highest. No database: room.php loads the state, calls this under a lock, and saves it. The rules for one
// player's well are in climb.php, the bots in bot.php.
//
// The room's state (roomState in HBHub-ClimbRooms):
// - phase: lobby, playing or ended. note: a line about who left, or null. spectators: ../spectators.php
// - settings: {minutes}: how long a round is
// - players: who sits in the room, by seat: {seat, userId (null for a bot), name, bot: 0 or its level}
// - game: null before the first round, otherwise {id: goes up every round, secret: decides the pieces (the same for
//   everyone), startsAt: Unix ms, limit: ticks, movedAt: when hbHubClimbAdvance() last ran, players, feed, feedNext,
//   recorded: whether results.php has stored it}
//   game.players: everyone in the round, also after they've left the room: {seat, userId, name, bot, next: a bot's next
//   piece's tick, g: the server's copy of their well (climb.php), played: how many of the page's inputs are in it, inbox:
//   attacks that haven't been put in it yet ({rows, hole, from, tries}), seen: Unix ms of their last report, status:
//   playing, top (topped out), time (still up when the time ran out), gone (stopped reporting) or left, kos, place}
//   feed: the last things that happened: {id, kind: attack, ko, floor, gone or left, seat, to?, rows?, floor?}
//
// How a page and the server stay together (hbHubClimbReport()):
// - The page plays the game itself, so a key press never waits for the server. About every second, and at once when it
//   sends rubble or is over, it reports how many ticks it has played and its inputs ("120L,131F"), counted from the
//   first of the round: 'first' is the number of the first one it sends. The server skips the ones it has, so a report
//   whose answer got lost is just sent again with whatever has happened since.
// - Rubble arrives in the answer. The page puts it in its queue and logs that as an input ("140G", the next attack), so
//   both sides take it on the same tick.
// - THE SERVER'S COPY IS THE GAME. When the two don't agree (hbHubClimbCheck()), the inputs don't make sense, the page is
//   ahead of or behind the clock, or it doesn't take its rubble, nobody is thrown out: the server's copy goes on
//   by itself up to the clock, and the page is told to carry on from it ('copy' in the view). A reloaded page starts the
//   same way. So a slowed down, sped up or rewritten page gets nothing out of it.
// - Someone who doesn't report for HBHUB_CLIMB_GONE_MS is out, and keeps the height they got to.
//
// Nothing here is hidden from the players but the secret and the attacks on their way to others.
require_once __DIR__ . '/climb.php';
require_once __DIR__ . '/bot.php';
require_once __DIR__ . '/../spectators.php';

const HBHUB_CLIMB_MIN_PLAYERS = 2; // bots count
const HBHUB_CLIMB_MAX_PLAYERS = 6;
const HBHUB_CLIMB_MINUTE_CHOICES = [3, 5, 10];
const HBHUB_CLIMB_DEFAULT_SETTINGS = ['minutes' => 5];
const HBHUB_CLIMB_COUNTDOWN_MS = 5000; // long enough for every page to hear of it (they ask every POLL_MS in climbGame.js)
const HBHUB_CLIMB_AHEAD_MS = 1500; // how far a report can be from the server's clock before the server's copy takes over
const HBHUB_CLIMB_BEHIND_MS = 4000;
const HBHUB_CLIMB_AWAY_MS = 5000; // shown as "connection lost" to the others
const HBHUB_CLIMB_GONE_MS = 20000;
const HBHUB_CLIMB_END_MS = 5000; // after the time is up, for the last reports to come in
const HBHUB_CLIMB_MOVE_MS = 1500; // the most a round stands still before someone just looking moves it on
const HBHUB_CLIMB_TRIES = 4; // answers an attack can be in before the page has to have taken it
const HBHUB_CLIMB_PIECES_AHEAD = 63; // nine bags: enough to play on for the time a lost connection is allowed
const HBHUB_CLIMB_MAX_INPUTS = 5000; // in one report
const HBHUB_CLIMB_FEED_MAX = 12;

function hbHubClimbNowMs(): int
{
    return (int) floor(microtime(true) * 1000);
}

function hbHubClimbNewState(): array
{
    return ['phase' => 'lobby', 'note' => null, 'spectators' => true, 'settings' => HBHUB_CLIMB_DEFAULT_SETTINGS,
        'players' => [], 'game' => null];
}

function hbHubClimbNewPlayer(int $seat, ?int $userId, string $name, int $bot = 0): array
{
    return ['seat' => $seat, 'userId' => $userId, 'name' => $name, 'bot' => $bot];
}

/**
 * The seats nobody sits in.
 *
 * @return list<int>
 */
function hbHubClimbFreeSeats(array $state): array
{
    return array_values(array_diff(range(1, HBHUB_CLIMB_MAX_PLAYERS), array_column($state['players'], 'seat')));
}

/**
 * Puts a player in the room, in seat order.
 */
function hbHubClimbAddPlayer(array &$state, array $player): void
{
    $state['players'][] = $player;
    usort($state['players'], static fn(array $a, array $b): int => $a['seat'] <=> $b['seat']);
    $state['note'] = null;
}

/**
 * The index in game.players of the user (null when they aren't in the round).
 */
function hbHubClimbIndexOfUser(array $state, int $userId): ?int
{
    foreach ($state['game']['players'] ?? [] as $index => $player) {
        if ($player['userId'] === $userId) {
            return $index;
        }
    }
    return null;
}

// What the host does --------------------------------------------------------------------------------------------------
// Each returns null when it's done, otherwise why not

function hbHubClimbAddBot(array &$state, bool $isHost, mixed $level): ?string
{
    if (!$isHost || $state['phase'] === 'playing') {
        return $isHost ? 'Bots can be added between rounds.' : 'Only the host can add bots.';
    }
    $level = filter_var($level, FILTER_VALIDATE_INT);
    if (!isset(HBHUB_CLIMB_BOTS[$level])) {
        return 'Choose how good the bot is.';
    }
    $free = hbHubClimbFreeSeats($state);
    if ($free === []) {
        return 'The game is full.';
    }
    $names = array_values(array_diff(HBHUB_CLIMB_BOT_NAMES, array_column($state['players'], 'name')));
    hbHubClimbAddPlayer($state, hbHubClimbNewPlayer($free[0], null, $names[0] ?? 'Bot', $level));
    return null;
}

function hbHubClimbRemoveBot(array &$state, bool $isHost, mixed $seat): ?string
{
    if (!$isHost || $state['phase'] === 'playing') {
        return $isHost ? 'Bots can be removed between rounds.' : 'Only the host can remove bots.';
    }
    $seat = filter_var($seat, FILTER_VALIDATE_INT);
    $state['players'] = array_values(array_filter($state['players'],
        static fn(array $player): bool => $player['bot'] === 0 || $player['seat'] !== $seat));
    return null;
}

function hbHubClimbChangeSettings(array &$state, bool $isHost, mixed $minutes): ?string
{
    if (!$isHost || $state['phase'] === 'playing') {
        return $isHost ? 'The settings can be changed between rounds.' : 'Only the host can change the settings.';
    }
    $minutes = filter_var($minutes, FILTER_VALIDATE_INT);
    if (!in_array($minutes, HBHUB_CLIMB_MINUTE_CHOICES, true)) {
        return 'Choose how long a round is.';
    }
    $state['settings'] = ['minutes' => $minutes];
    return null;
}

function hbHubClimbStart(array &$state, bool $isHost, int $now): ?string
{
    if (!$isHost) {
        return 'Only the host can start the game.';
    }
    if ($state['phase'] === 'playing') {
        return null; // a double click
    }
    if (count($state['players']) < HBHUB_CLIMB_MIN_PLAYERS) {
        return 'You need at least ' . HBHUB_CLIMB_MIN_PLAYERS . ' players. Add a bot to try it on your own.';
    }

    $secret = bin2hex(random_bytes(16));
    $startsAt = $now + HBHUB_CLIMB_COUNTDOWN_MS;
    $limit = $state['settings']['minutes'] * HBHUB_CLIMB_MINUTE_TICKS;
    $state['phase'] = 'playing';
    $state['note'] = null;
    $state['game'] = [
        'id' => ($state['game']['id'] ?? 0) + 1, 'secret' => $secret, 'startsAt' => $startsAt, 'limit' => $limit,
        'movedAt' => $now, 'feed' => [], 'feedNext' => 1, 'recorded' => false,
        'players' => array_map(static fn(array $player): array => $player + [
            'next' => $player['bot'] ? HBHUB_CLIMB_BOTS[$player['bot']]['ticks'] : 0,
            'g' => hbHubClimbFresh($secret, $limit), 'played' => 0, 'inbox' => [], 'seen' => $startsAt,
            'status' => 'playing', 'kos' => 0, 'place' => null,
        ], $state['players']),
    ];
    return null;
}

// The round ------------------------------------------------------------------------------------------------------------

/**
 * Adds something that happened to the round's feed, which only keeps the last few.
 */
function hbHubClimbFeed(array &$game, string $kind, int $seat, array $more = []): void
{
    $game['feed'][] = ['id' => $game['feedNext']++, 'kind' => $kind, 'seat' => $seat] + $more;
    $game['feed'] = array_slice($game['feed'], -HBHUB_CLIMB_FEED_MAX);
}

/**
 * After player $index's well has moved on: hands out the rubble it sent, each attack to someone random who's still up,
 * and notes a checkpoint reached or that they're out. $floorBefore is the checkpoint they were at.
 */
function hbHubClimbSettle(array &$game, int $index, int $floorBefore): void
{
    $player = &$game['players'][$index];
    foreach ($player['g']['out'] as $rows) {
        $targets = array_keys(array_filter($game['players'],
            static fn(array $other, int $key): bool => $key !== $index && $other['status'] === 'playing', ARRAY_FILTER_USE_BOTH));
        if ($targets === []) {
            break; // the last one up: it goes nowhere
        }
        $target = &$game['players'][$targets[random_int(0, count($targets) - 1)]];
        $target['inbox'][] = ['rows' => $rows, 'hole' => random_int(0, HBHUB_BLOCKFALL_COLS - 1), 'from' => $player['seat'], 'tries' => 0];
        hbHubClimbFeed($game, 'attack', $player['seat'], ['to' => $target['seat'], 'rows' => $rows]);
        unset($target);
    }
    $player['g']['out'] = [];

    if ($player['g']['floor'] > $floorBefore) {
        hbHubClimbFeed($game, 'floor', $player['seat'], ['floor' => $player['g']['floor']]);
    }
    if ($player['g']['over'] !== '' && $player['status'] === 'playing') {
        $player['status'] = $player['g']['over'];
        if ($player['status'] === 'top') {
            // The KO goes to whoever's rubble came up last
            $by = $player['g']['by'];
            foreach ($game['players'] as &$other) {
                if ($by !== 0 && $other['seat'] === $by) {
                    $other['kos']++;
                }
            }
            unset($other);
            hbHubClimbFeed($game, 'ko', $player['seat'], ['to' => $by]);
        }
    }
}

/**
 * The inputs a report sends ("120L,120+,140G", or empty) as a list of [tick, letter], or null when they aren't inputs.
 *
 * @return list<array{int, string}>|null
 */
function hbHubClimbInputs(mixed $inputs): ?array
{
    if ($inputs === '') {
        return [];
    }
    if (!is_string($inputs) || !preg_match('/^\d{1,6}[LRDFHG+\-](?:,\d{1,6}[LRDFHG+\-])*+$/', $inputs)) {
        return null;
    }
    $list = array_map(static fn(string $part): array => [(int) substr($part, 0, -1), $part[-1]], explode(',', $inputs));
    return count($list) <= HBHUB_CLIMB_MAX_INPUTS ? $list : null;
}

/**
 * The user's page reports that it has played $ticks ticks, with $inputs from number $first on, and that its game stands
 * at $check (see the top). Plays the same on the server's copy. Returns whether the page has to take the server's copy.
 */
function hbHubClimbReport(array &$state, int $userId, mixed $ticks, mixed $first, mixed $inputs, mixed $check, int $now): bool
{
    $index = $state['phase'] === 'playing' ? hbHubClimbIndexOfUser($state, $userId) : null;
    if ($index === null || $state['game']['players'][$index]['status'] !== 'playing') {
        return true;
    }
    $game = &$state['game'];
    $player = &$game['players'][$index];
    $g = &$player['g'];
    $secret = $game['secret'];
    $floorBefore = $g['floor'];
    $player['seen'] = max($player['seen'], $now);

    $elapsedMs = max(0, $now - $game['startsAt']);
    $ticks = filter_var($ticks, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
    $first = filter_var($first, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
    $list = hbHubClimbInputs($inputs);
    $isGood = $ticks !== false && $first !== false && $list !== null && $first <= $player['played'] && $ticks >= $g['ticks']
        && $ticks <= $g['limit'] && $ticks * HBHUB_BLOCKFALL_TICK_MS <= $elapsedMs + HBHUB_CLIMB_AHEAD_MS;

    if ($isGood) {
        $list = array_slice($list, $player['played'] - $first);
        $next = 0;
        while (true) {
            while ($g['over'] === '' && isset($list[$next]) && $list[$next][0] === $g['ticks']) {
                $letter = $list[$next][1];
                if ($letter === 'G') {
                    $attack = array_shift($player['inbox']);
                    if ($attack === null) {
                        break 2; // there isn't one
                    }
                    hbHubClimbReceive($g, $attack['rows'], $attack['hole'], $attack['from']);
                } else {
                    hbHubClimbInput($g, $letter, $secret);
                }
                $next++;
            }
            if ($g['over'] !== '' || $g['ticks'] >= $ticks) {
                break;
            }
            hbHubClimbTick($g, $secret);
        }
        $player['played'] += $next;
        $isGood = $next === count($list) && $check === hbHubClimbCheck($g);
    }

    // Rubble the page has been told of several times and still hasn't taken is taken for it
    if (($player['inbox'][0]['tries'] ?? 0) >= HBHUB_CLIMB_TRIES && $g['over'] === '') {
        foreach ($player['inbox'] as $attack) {
            hbHubClimbReceive($g, $attack['rows'], $attack['hole'], $attack['from']);
        }
        $player['inbox'] = [];
        $isGood = false;
    }
    // Too far behind the clock: the game goes on without them
    $least = intdiv($elapsedMs - HBHUB_CLIMB_BEHIND_MS, HBHUB_BLOCKFALL_TICK_MS);
    while ($g['over'] === '' && $g['ticks'] < $least) {
        hbHubClimbTick($g, $secret);
        $isGood = false;
    }

    hbHubClimbSettle($game, $index, $floorBefore);
    return !$isGood;
}

/**
 * Whether the round has stood still long enough that someone just looking at it has to move it on.
 */
function hbHubClimbIsDue(array $state, int $now): bool
{
    return $state['phase'] === 'playing' && $now - $state['game']['movedAt'] >= HBHUB_CLIMB_MOVE_MS;
}

/**
 * Moves the round on to $now: the bots play, whoever has stopped reporting is out, and it ends once no person is still up
 * or the time is up.
 */
function hbHubClimbAdvance(array &$state, int $now): void
{
    if ($state['phase'] !== 'playing') {
        return;
    }
    $game = &$state['game'];
    $game['movedAt'] = $now;
    $elapsedMs = $now - $game['startsAt'];
    $isTimeUp = $elapsedMs >= $game['limit'] * HBHUB_BLOCKFALL_TICK_MS + HBHUB_CLIMB_END_MS;

    $people = 0;
    foreach (array_keys($game['players']) as $index) {
        $player = &$game['players'][$index];
        if ($player['status'] === 'playing' && $player['bot'] > 0 && $elapsedMs > 0) {
            $floorBefore = $player['g']['floor'];
            hbHubClimbBotPlay($player, intdiv($elapsedMs, HBHUB_BLOCKFALL_TICK_MS), $game['secret']);
            hbHubClimbSettle($game, $index, $floorBefore);
        } elseif ($player['status'] === 'playing' && $player['bot'] === 0 && $now - $player['seen'] >= HBHUB_CLIMB_GONE_MS) {
            $player['status'] = 'gone';
            hbHubClimbFeed($game, 'gone', $player['seat']);
        } elseif ($player['status'] === 'playing' && $isTimeUp && $player['bot'] === 0) {
            // The last report never came: the server's copy plays the rest by itself
            $floorBefore = $player['g']['floor'];
            while ($player['g']['over'] === '') {
                hbHubClimbTick($player['g'], $game['secret']);
            }
            hbHubClimbSettle($game, $index, $floorBefore);
        }
        $people += $player['status'] === 'playing' && $player['bot'] === 0 ? 1 : 0;
        unset($player);
    }

    if ($people === 0) {
        hbHubClimbEnd($state);
    }
}

/**
 * The round is over: everyone gets their place. The highest point reached decides, then who stayed up the longest; two who
 * are alike in both share the place. Whoever left or was gone comes after everyone who didn't.
 */
function hbHubClimbEnd(array &$state): void
{
    $state['phase'] = 'ended';
    $rank = static fn(array $player): array => [in_array($player['status'], ['left', 'gone'], true) ? 0 : 1, $player['g']['top'], $player['g']['ticks']];
    $players = &$state['game']['players'];
    foreach ($players as &$player) {
        $player['place'] = 1 + count(array_filter($players, static fn(array $other): bool => $rank($other) > $rank($player)));
    }
}

/**
 * The user leaves the room. In a round they're still up in, they're out of it.
 */
function hbHubClimbDrop(array &$state, int $userId, bool $isGone, int $now): void
{
    foreach ($state['players'] as $player) {
        if ($player['userId'] === $userId) {
            $state['note'] = $player['name'] . ($isGone ? ' was gone too long, and has left.' : ' left.');
        }
    }
    $state['players'] = array_values(array_filter($state['players'], static fn(array $player): bool => $player['userId'] !== $userId));

    $index = $state['phase'] === 'playing' ? hbHubClimbIndexOfUser($state, $userId) : null;
    if ($index !== null && $state['game']['players'][$index]['status'] === 'playing') {
        $status = $isGone ? 'gone' : 'left';
        $state['game']['players'][$index]['status'] = $status;
        hbHubClimbFeed($state['game'], $status, $state['game']['players'][$index]['seat']);
        hbHubClimbAdvance($state, $now);
    }
}

// What the page gets --------------------------------------------------------------------------------------------------

/**
 * The room as $viewerId sees it (HBHUB_GAMES_SPECTATOR_ID for someone watching). $people is [userId => {name, avatar}],
 * $away the userIds whose page hasn't been heard from. $withCopy adds the server's copy of their own well.
 * An attack that's sent along here counts as told (tries), so the state has to be saved after this.
 */
function hbHubClimbView(array &$state, array $people, array $away, int $viewerId, ?int $hostId, bool $withCopy, int $now): array
{
    $person = static fn(array $player): array => [
        'seat' => $player['seat'],
        'name' => $people[$player['userId'] ?? -1]['name'] ?? $player['name'],
        'avatar' => $people[$player['userId'] ?? -1]['avatar'] ?? null,
        'bot' => $player['bot'],
        'isYou' => $player['userId'] === $viewerId,
    ];
    $view = [
        'phase' => $state['phase'],
        'note' => $state['note'],
        'isHost' => $hostId === $viewerId,
        'spectators' => hbHubGamesSpectatorsOn($state),
        'settings' => $state['settings'],
        'players' => array_map(static fn(array $player): array => $person($player) + [
            'isHost' => $player['userId'] !== null && $player['userId'] === $hostId,
            'away' => in_array($player['userId'], $away, true),
        ], $state['players']),
        'round' => null,
    ];
    if ($state['game'] === null) {
        return $view;
    }

    $game = &$state['game'];
    $view['round'] = [
        'id' => $game['id'], 'now' => $now, 'startsAt' => $game['startsAt'], 'limit' => $game['limit'],
        'practice' => hbHubClimbIsPractice($game),
        'feed' => $game['feed'],
        'players' => array_map(static fn(array $player): array => $person($player) + [
            'board' => substr($player['g']['board'], HBHUB_BLOCKFALL_HIDDEN * HBHUB_BLOCKFALL_COLS),
            'height' => $player['g']['height'], 'top' => $player['g']['top'], 'floor' => $player['g']['floor'],
            'lines' => $player['g']['lines'], 'sent' => $player['g']['sent'], 'blocked' => $player['g']['blocked'],
            'kos' => $player['kos'], 'status' => $player['status'], 'place' => $player['place'],
            'incoming' => array_sum(array_column($player['g']['queue'], 0)) + array_sum(array_column($player['inbox'], 'rows')),
            'away' => $player['bot'] === 0 && $player['status'] === 'playing' && $now - $player['seen'] >= HBHUB_CLIMB_AWAY_MS,
        ], $game['players']),
        'you' => null,
    ];

    $index = hbHubClimbIndexOfUser($state, $viewerId);
    if ($index !== null && $state['phase'] === 'playing') {
        $player = &$game['players'][$index];
        foreach ($player['inbox'] as &$attack) {
            $attack['tries']++;
        }
        unset($attack);
        $view['round']['you'] = [
            'status' => $player['status'],
            'played' => $player['played'],
            // Numbered from the first of the round, so an attack in two answers is only taken once
            'attacksFrom' => $player['g']['got'],
            'attacks' => array_map(static fn(array $attack): array => [$attack['rows'], $attack['hole'], $attack['from']], $player['inbox']),
            'copy' => $withCopy ? array_diff_key($player['g'], ['score' => 0]) : null,
        ] + hbHubBlockfallPieces($game['secret'], $player['g']['drawn'], $player['g']['drawn'] + HBHUB_CLIMB_PIECES_AHEAD);
    }
    return $view;
}

// A round with a bot in it is practice: it doesn't count for the records or the leaderboard
function hbHubClimbIsPractice(array $game): bool
{
    return array_sum(array_column($game['players'], 'bot')) > 0;
}
