<?php
// Who has made and tested Growth out of hand, for Credits on its start screen (games/growth-out-of-hand/index.php): their names, and
// what each one's own android looks like right now. What others have made for the game (the music and the sounds) is in
// legal/credits.php.
//
// The looks are the same as in the game's chat (hbHubFarmChatLooks()), so a new hat is in Credits too the next time the page loads.
// A new tester is a line in HBHUB_FARM_TESTERS. legal/privacy.php says that their androids are shown here.
declare(strict_types=1);

require_once __DIR__ . '/chat.php';

// Who made the game: the one on the ground with the remote
const HBHUB_FARM_MAKER_ID = 1; // userId in HBHub-Users
const HBHUB_FARM_MAKER_NAME = 'Noah G. Nielsen';

// userId in HBHub-Users => the name they're credited with, in the order they hang in, from the left
const HBHUB_FARM_TESTERS = [
    18 => '__God__',
    11 => 'Fred The King',
    9 => 'Kamilla',
    156 => 'Mr. Dac Le',
    65 => 'vhen',
];

/**
 * Who made the game and who has tested it, with the paint job and the hat their androids have on, or null for the ones everyone
 * starts with. That's also what someone without a farm gets.
 *
 * @param ?PDO $db null gives everyone the looks everyone starts with (tools/farm-trailer/page.php, which has no database)
 * @return array{maker: array{name: string, skin: ?string, hat: ?string}, testers: list<array{name: string, skin: ?string, hat: ?string}>}
 */
function hbHubFarmCredits(?PDO $db): array
{
    $looks = $db === null ? [] : hbHubFarmChatLooks($db, [HBHUB_FARM_MAKER_ID, ...array_keys(HBHUB_FARM_TESTERS)]);
    $person = static fn (int $userId, string $name): array => ['name' => $name] + ($looks[$userId] ?? ['skin' => null, 'hat' => null]);
    return [
        'maker' => $person(HBHUB_FARM_MAKER_ID, HBHUB_FARM_MAKER_NAME),
        'testers' => array_map($person, array_keys(HBHUB_FARM_TESTERS), HBHUB_FARM_TESTERS),
    ];
}
