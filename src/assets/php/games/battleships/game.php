<?php
const FLEET_STANDARD = [5, 4, 3, 3, 2];
const FLEET_LEGACY = [4, 3, 2];

// The client submits only the bow and direction for each ship, longest first.
function fleetPlace(mixed $lines, int $width, int $depth = 1, array $sizes = FLEET_STANDARD): array
{
    if (!is_array($lines) || !array_is_list($lines) || count($lines) !== count($sizes)) {
        throw new DomainException('Place all ships.');
    }
    $cells = [];
    foreach ($sizes as $k => $length) {
        $start = $lines[$k][0] ?? null;
        $step = $lines[$k][1] ?? null;
        if (!is_int($start) || $start < 0 || $start >= $width ** 2 * $depth
            || !is_int($step) || !in_array(abs($step), [1, $width, $width ** 2], true)) {
            throw new DomainException('Invalid placement.');
        }
        $vertical = abs($step) === $width ** 2;
        $axis = intdiv($start, abs($step)) % $width;
        $end = $axis + ($step <=> 0) * ($length - 1);
        if ($end < 0 || $end >= ($vertical ? $depth : $width)) {
            throw new DomainException('Keep ships inside the grid.');
        }
        for ($j = 0; $j < $length; $j++) {
            $cells[] = $start + $step * $j;
        }
    }
    if (count(array_unique($cells)) !== array_sum($sizes)) {
        throw new DomainException('Ships cannot overlap.');
    }
    return $cells;
}

function fleetBot(int $width, int $depth = 1, array $sizes = FLEET_STANDARD): array
{
    while (true) {
        $lines = [];
        foreach ($sizes as $size) {
            $a = random_int(0, $width - $size);
            $b = random_int(0, $width - 1);
            if ($depth > 1 && random_int(0, 2) === 2) {
                $lines[] = [random_int(0, $depth - $size) * $width ** 2 + random_int(0, $width ** 2 - 1), $width ** 2];
                continue;
            }
            $base = random_int(0, $depth - 1) * $width ** 2;
            $lines[] = random_int(0, 1) ? [$base + $a + $width * $b, 1] : [$base + $b + $width * $a, $width];
        }
        try {
            return fleetPlace($lines, $width, $depth, $sizes);
        } catch (DomainException) {
            // Draw another layout on overlap.
        }
    }
}

function fleetNear(int $a, int $b, int $width): bool
{
    return abs($a % $width - $b % $width) <= 1
        && abs(intdiv($a, $width) % $width - intdiv($b, $width) % $width) <= 1
        && abs(intdiv($a, $width ** 2) - intdiv($b, $width ** 2)) <= 1;
}

// The bot only uses prior observations, just like a player.
function fleetChoose(array $shots, int $width, int $depth = 1): int
{
    $plane = $width ** 2;
    $scores = array_fill(0, $plane * $depth, 1);
    // Inspect just the 8 or 26 adjacent cells per observation.
    foreach ($shots as $i => $value) {
        unset($scores[$i]);
        for ($dz = $depth > 1 ? -1 : 0; $dz <= ($depth > 1 ? 1 : 0); $dz++) {
            for ($dy = -1; $dy <= 1; $dy++) {
                for ($dx = -1; $dx <= 1; $dx++) {
                    $j = $i + $dz * $plane + $dy * $width + $dx;
                    if (!isset($scores[$j]) || !fleetNear($i, $j, $width)) {
                        continue;
                    }
                    $scores[$j] += match ($value) {
                        0 => -1000,
                        'hit' => abs($dx) + abs($dy) + abs($dz) === 1 ? 5 : 0,
                        default => $value,
                    };
                }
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
    $width = $state['width'] ?? 8;
    if (!is_int($cell) || $cell < 0 || $cell >= $width ** 2 * ($state['depth'] ?? 1) || isset($state['shots'][$seat][$cell])) {
        throw new DomainException('Pick an unexplored square.');
    }
    $target = $state['ships'][1 - $seat];
    $state['shots'][$seat][$cell] = in_array($cell, $target, true)
        ? 'hit' : count(array_filter($target, fn ($j) => fleetNear($cell, $j, $width)));
    $outcome = 'Miss';
    if ($state['shots'][$seat][$cell] === 'hit') {
        $outcome = 'Hit';
        $offset = 0;
        $sunk = 0;
        foreach ($state['sizes'] ?? FLEET_LEGACY as $length) {
            $ship = array_slice($target, $offset, $length);
            $offset += $length;
            if (!array_diff($ship, array_keys($state['shots'][$seat]))) {
                $sunk++;
                if (in_array($cell, $ship, true)) {
                    $outcome = 'Sunk!';
                }
            }
        }
        if ($sunk === count($state['sizes'] ?? FLEET_LEGACY)) {
            $state['winner'] = $seat;
        }
    }
    $state['lastShot'][$seat] = ['cell' => $cell, 'outcome' => $outcome];
    $state['turn'] = 1 - $seat;
}

function fleetView(array $state, int $seat): array
{
    $other = 1 - $seat;
    $sunk = [];
    $offset = 0;
    foreach ($state['sizes'] ?? FLEET_LEGACY as $index => $length) {
        $cells = array_slice($state['ships'][$other], $offset, $length);
        $offset += $length;
        if (count($cells) === $length && !array_diff($cells, array_keys($state['shots'][$seat]))) {
            $sunk[$index] = $cells;
        }
    }
    return [
        'sunk' => (object) $sunk,
        'sizes' => $state['sizes'] ?? FLEET_LEGACY,
        'lastShot' => $state['lastShot'][$seat] ?? null,
        'lastIncoming' => $state['lastShot'][$other] ?? null,
        'depth' => $state['depth'] ?? 1,
        'width' => $state['width'] ?? 8,
        'opponent' => $state['names'][$other],
        'ships' => $state['ships'][$seat],
        'ready' => (bool) $state['ships'][$other],
        'outgoing' => (object) $state['shots'][$seat],
        'incoming' => (object) $state['shots'][$other],
        'turn' => $state['turn'] === $seat,
        'result' => $state['winner'] === null ? null : ($state['winner'] === $seat ? 'You won!' : 'You lost'),
    ];
}

// A separate allowlist for spectators. No fleet, sonar, code or ship identities.
function fleetSpectatorView(array $state): array
{
    $visible = static fn (array $shots) => (object) array_map(
        static fn ($value) => $value === 'hit' ? 'hit' : 'miss', $shots
    );
    return [
        'watching' => true,
        'players' => $state['names'],
        'turn' => $state['turn'],
        'sizes' => $state['sizes'] ?? FLEET_LEGACY,
        'depth' => $state['depth'] ?? 1,
        'width' => $state['width'] ?? 8,
        'outgoing' => $visible($state['shots'][0]),
        'incoming' => $visible($state['shots'][1]),
        'result' => $state['winner'] === null ? null : $state['names'][$state['winner']] . ' won!',
    ];
}
