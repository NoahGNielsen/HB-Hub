<?php
// Who has tested Growth out of hand, for Credits on its start screen (games/growth-out-of-hand/index.php): their names, and what
// each one's own android looks like right now. Who made the game is in the page itself, and what others have made for it (the music
// and the sounds) is in legal/credits.php.
//
// The looks are the same as in the game's chat (hbHubFarmChatLooks()), so a new hat is in Credits too the next time the page loads.
// A new tester is a line in HBHUB_FARM_TESTERS. legal/privacy.php says that their androids are shown here.
declare(strict_types=1);

require_once __DIR__ . '/chat.php';

// userId in HBHub-Users => the name they're credited with, in the order they stand in
const HBHUB_FARM_TESTERS = [
    18 => '__God__',
    11 => 'Fred The King',
    9 => 'Kamilla',
    156 => 'Mr. Dac Le',
    65 => 'vhen',
];

/**
 * The testers, with the paint job and the hat their androids have on, or null for the ones everyone starts with. That's also what
 * someone without a farm gets.
 *
 * @return list<array{name: string, skin: ?string, hat: ?string}>
 */
function hbHubFarmTesters(PDO $db): array
{
    $looks = hbHubFarmChatLooks($db, array_keys(HBHUB_FARM_TESTERS));
    return array_map(
        static fn (int $userId, string $name): array => ['name' => $name] + ($looks[$userId] ?? ['skin' => null, 'hat' => null]),
        array_keys(HBHUB_FARM_TESTERS),
        HBHUB_FARM_TESTERS,
    );
}
