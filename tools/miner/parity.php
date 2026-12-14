<?php
// The PHP half of Ore Mining Inc.'s parity test (tools/miner/parity.sh). For each fixture in tools/miner/fixtures/
// ({start: a save, or part of one; saves: [{actions: [...], now}]}) it plays the saves one after the other the way
// save.php does (the save comes out of the database as JSON, hbHubMinerNormalize(), then hbHubMinerReplay() without
// giving to the Engine), and prints, per save, the game it started from and the game it ended with. parity.mjs plays
// the same saves through the page's rules (spaceOreMiner.js) from the same starts, and compares the ends exactly.
// Prints one JSON object: {fixtureName: [{start, end, offline, recovered}, ...]}.
//
// A fixture with a 'patch' ({CONSTANT: {key: value, ...}}, e.g. a planet that's only for the test in
// HBHUB_MINER_PLANETS) is played in a PHP process of its own, on a copy of miner.php with those entries added to the end
// of each constant's array. Its config (hbHubMinerConfig() with the patch) comes along in '@configs', so parity.mjs
// plays it with the same. That's how a new planet is shown to need nothing but its data.
declare(strict_types=1);

$_SERVER['DOCUMENT_ROOT'] = __DIR__ . '/../../src';
$_SERVER['HTTP_HOST'] = 'localhost';
$only = $argv[1] ?? null;
$patched = in_array('--patched', $argv, true); // this process plays one patched fixture ($only)
if ($patched) {
    $fixture = json_decode((string) file_get_contents(__DIR__ . '/fixtures/' . $only . '.json'), true, 512, JSON_THROW_ON_ERROR);
    require parityPatchedMiner($fixture['patch']);
} else {
    require __DIR__ . '/../../src/assets/php/games/spaceOreMiner/miner.php';
}

$out = [];
foreach (glob(__DIR__ . '/fixtures/*.json') as $file) {
    $name = basename($file, '.json');
    if ($only !== null && $only !== $name) {
        continue;
    }
    $fixture = json_decode((string) file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
    if (isset($fixture['patch']) && !$patched) { // in a process of its own, with the patched rules
        $theirs = json_decode((string) shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' '
            . escapeshellarg($name) . ' --patched'), true, 512, JSON_THROW_ON_ERROR);
        $out[$name] = $theirs[$name];
        $out['@configs'][$name] = $theirs['@configs'][$name];
        continue;
    }
    if ($patched) {
        $out['@configs'][$name] = hbHubMinerConfig();
    }
    $saved = $fixture['start'];
    $rows = [];
    foreach ($fixture['saves'] as $save) {
        // Through JSON, as the database keeps it
        $saved = json_decode(is_string($saved) ? $saved : json_encode($saved, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        $state = hbHubMinerNormalize($saved, (int) $save['now']);
        $start = $state;
        // A fixture with 'give' plays as a member who can give to the Engine, and its gifts are compared too
        $replay = hbHubMinerReplay($state, $save['actions'], $save['recovered'] ?? [], (int) $save['now'], (bool) ($fixture['give'] ?? false));
        $rows[] = ['start' => hbHubMinerView($start), 'end' => hbHubMinerView($state), 'offline' => $replay['offline'], 'recovered' => $replay['recovered'],
            'given' => $replay['given'],
            'storage' => storageProblems($state, (int) $save['now'])];
        $saved = hbHubMinerEncode($state); // as the database keeps it
    }
    $out[$name] = $rows;
}
echo json_encode($out, JSON_THROW_ON_ERROR);

/**
 * A copy of miner.php (in the temp folder) with $patch's entries added to the end of each constant's array, for a
 * fixture that tests rules with data the game doesn't have. Its own includes still point at the real folder.
 */
function parityPatchedMiner(array $patch): string
{
    $dir = realpath(__DIR__ . '/../../src/assets/php/games/spaceOreMiner');
    $source = (string) file_get_contents($dir . '/miner.php');
    foreach ($patch as $constant => $entries) {
        $start = strpos($source, 'const ' . $constant . ' = [');
        if ($start === false || !preg_match('/\R\];/', $source, $match, PREG_OFFSET_CAPTURE, $start)) {
            throw new RuntimeException('parity.php: no array constant ' . $constant . ' in miner.php');
        }
        $end = $match[0][1] + strlen($match[0][0]);
        $source = substr($source, 0, $end - 1) . ' + ' . var_export($entries, true) . ';' . substr($source, $end);
    }
    $file = sys_get_temp_dir() . '/parityMiner' . getmypid() . '.php';
    file_put_contents($file, str_replace('__DIR__', var_export($dir, true), $source));
    register_shutdown_function(static fn () => @unlink($file));
    return $file;
}

/**
 * What's wrong with how $state goes into the database: read back from what hbHubMinerEncode() stores (as save.php
 * does, through hbHubMinerNormalize()), it must be the same game. The order of keys doesn't count (an Anomaly's game
 * comes back with 'mods' first). parity.mjs counts each line as a difference.
 */
function storageProblems(array $state, int $now): array
{
    $stored = json_decode(hbHubMinerEncode($state), true, 512, JSON_THROW_ON_ERROR);
    $back = storageSorted(json_decode(json_encode(hbHubMinerView(hbHubMinerNormalize($stored, $now))), true));
    $same = storageSorted(json_decode(json_encode(hbHubMinerView($state)), true));
    $problems = [];
    foreach (array_unique(array_merge(array_keys($same), array_keys($back))) as $key) {
        if (json_encode($back[$key] ?? null) !== json_encode($same[$key] ?? null)) {
            $problems[] = "'$key' read back from the database is not the same";
        }
    }
    return $problems;
}

/** $value with the keys of every object in it sorted (lists keep their order). */
function storageSorted(mixed $value): mixed
{
    if (!is_array($value)) {
        return $value;
    }
    $value = array_map('storageSorted', $value);
    if (!array_is_list($value)) {
        ksort($value);
    }
    return $value;
}
