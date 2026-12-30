<?php
// Growth out of hand's recorded sound effects: where the file is and who made what's in it. The file is assets/games/unit-01/sounds/recorded.flac, with all
// of them after each other, and assets/games/unit-01/farmSounds.js plays them (RECORDED there says where in it each one is) and makes the rest itself.
//
// Used by games/growth-out-of-hand/index.php (hbHubFarmSoundsUrl(), as data-sounds on the page) and legal/credits.php (all of the list).
//
// Every pack is CC0 on its page at OpenGameArt (or at url, when it's from somewhere else), so nobody has to be credited, but they all are. Most sounds are put together of a few recordings, cut
// short. It's a FLAC and not an MP3, as an MP3 gets a bit of silence at its start that isn't the same in every browser, and then the places in it are off.

const HBHUB_FARM_SOUND_PACKS = [
    ['name' => 'Shovel Sound', 'by' => 'themightyglider', 'page' => 'shovel-sound'],
    ['name' => 'Sow seeds', 'by' => 'themightyglider', 'page' => 'sow-seeds'],
    ['name' => 'Fantozzi\'s Footsteps (Grass/Sand & Stone)', 'by' => 'Fantozzi', 'page' => 'fantozzis-footsteps-grasssand-stone'],
    ['name' => '20 Rustles of dry leaves', 'by' => 'qubodup', 'page' => '20-rustles-dry-leaves'],
    ['name' => 'various scissors', 'by' => 'sinny', 'page' => 'various-scissors'],
    ['name' => '50 RPG sound effects', 'by' => 'Kenney', 'page' => '50-rpg-sound-effects'],
    ['name' => '40 CC0 water / splash / slime SFX', 'by' => 'rubberduck', 'page' => '40-cc0-water-splash-slime-sfx'],
    ['name' => '25 CC0 mud sfx', 'by' => 'rubberduck', 'page' => '25-cc0-mud-sfx'],
    ['name' => '80 CC0 RPG SFX', 'by' => 'rubberduck', 'page' => '80-cc0-rpg-sfx'],
    ['name' => '75 CC0 breaking / falling / hit sfx', 'by' => 'rubberduck', 'page' => '75-cc0-breaking-falling-hit-sfx'],
    ['name' => '100 CC0 metal and wood SFX', 'by' => 'rubberduck', 'page' => '100-cc0-metal-and-wood-sfx'],
    ['name' => '100 CC0 SFX', 'by' => 'rubberduck', 'page' => '100-cc0-sfx'],
    ['name' => '100 CC0 SFX #2', 'by' => 'rubberduck', 'page' => '100-cc0-sfx-2'],
    ['name' => 'Fantasy Accessory SFX Library', 'by' => 'Vehicle', 'page' => 'fantasy-accessory-sfx-library'],
    ['name' => '202 More Sound Effects', 'by' => 'OwlishMedia', 'page' => '202-more-sound-effects'],
    ['name' => 'Swishes Sound Pack', 'by' => 'artisticdude', 'page' => 'swishes-sound-pack'],
    ['name' => 'Indistinct deep male mumble', 'by' => 'dynamique', 'url' => 'https://freesound.org/people/dynamique/sounds/536967/'], // Niels's voice
];

/** Where that one of HBHUB_FARM_SOUND_PACKS comes from. */
function hbHubFarmSoundPackUrl(array $pack): string
{
    return $pack['url'] ?? 'https://opengameart.org/content/' . $pack['page'];
}

/** The address of the file with the recordings. */
function hbHubFarmSoundsUrl(): string
{
    $path = '/assets/games/unit-01/sounds/recorded.flac';
    return $path . '?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . $path);
}
