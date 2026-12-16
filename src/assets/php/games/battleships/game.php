<?php
// The client submits only the bow and direction for each ship, longest first.
function fleetPlace(mixed $lines): array
{
    if (!is_array($lines) || !array_is_list($lines) || count($lines) !== 3) {
        throw new DomainException('Place all three ships.');
    }
    $cells = [];
    foreach ([4, 3, 2] as $k => $length) {
        $start = $lines[$k][0] ?? null;
        $step = $lines[$k][1] ?? null;
        if (!is_int($start) || $start < 0 || $start > 63 || !in_array($step, [1, 8], true)
            || ($step === 1 ? $start % 8 : intdiv($start, 8)) + $length > 8) {
            throw new DomainException('Keep ships inside the grid.');
        }
        for ($j = 0; $j < $length; $j++) {
            $cells[] = $start + $step * $j;
        }
    }
    if (count(array_unique($cells)) !== 9) {
        throw new DomainException('Ships cannot overlap.');
    }
    return $cells;
}

function fleetBot(): array
{
    while (true) {
        $lines = [];
        foreach ([4, 3, 2] as $size) {
            $a = random_int(0, 8 - $size);
            $b = random_int(0, 7);
            $lines[] = random_int(0, 1) ? [$a + 8 * $b, 1] : [$b + 8 * $a, 8];
        }
        try {
            return fleetPlace($lines);
        } catch (DomainException) {
            // Draw another layout on overlap.
        }
    }
}

function fleetNear(int $a, int $b): bool
{
    return abs($a % 8 - $b % 8) <= 1 && abs(intdiv($a, 8) - intdiv($b, 8)) <= 1;
}

// The bot only uses prior observations, just like a player.
function fleetChoose(array $shots): int
{
    $scores = array_fill(0, 64, 1);
    foreach ($shots as $i => $value) {
        unset($scores[$i]);
        foreach ($scores as $j => $score) {
            if (fleetNear($i, $j)) {
                $scores[$j] += match ($value) {
                    0 => -1000,
                    'hit' => in_array(abs($i - $j), [1, 8]) ? 5 : 0,
                    default => $value,
                };
            }
        }
    }
    $best = array_keys($scores, max($scores));
    return $best[array_rand($best)];
}

function fleetMove(array &$state, int $seat, mixed $cell): void
{
    if ($state['winner'] !== null || $state['turn'] !== $seat || !$state['ships'][0] || !$state['ships'][1]) {
        throw new DomainException('Wait for your turn.');
    }
    if (!is_int($cell) || $cell < 0 || $cell > 63 || isset($state['shots'][$seat][$cell])) {
        throw new DomainException('Pick an unexplored square.');
    }
    $target = $state['ships'][1 - $seat];
    $state['shots'][$seat][$cell] = in_array($cell, $target, true)
        ? 'hit' : count(array_filter($target, fn ($j) => fleetNear($cell, $j)));
    if (count(array_intersect($target, array_keys($state['shots'][$seat]))) === 9) {
        $state['winner'] = $seat;
    }
    $state['turn'] = 1 - $seat;
}

function fleetView(array $state, int $seat): array
{
    $other = 1 - $seat;
    return [
        'opponent' => $state['names'][$other],
        'ships' => $state['ships'][$seat],
        'ready' => (bool) $state['ships'][$other],
        'outgoing' => (object) $state['shots'][$seat],
        'incoming' => (object) $state['shots'][$other],
        'turn' => $state['turn'] === $seat,
        'result' => $state['winner'] === null ? null : ($state['winner'] === $seat ? 'You won!' : 'You lost'),
    ];
}
