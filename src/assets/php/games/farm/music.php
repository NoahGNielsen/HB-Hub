<?php
// Growth out of hand's music: which songs there are, who made them and when the game plays them. The files are in
// assets/games/unit-01/music/, and assets/games/unit-01/farmMusic.js plays them.
//
// Used by games/growth-out-of-hand/index.php (hbHubFarmMusicFiles(), as data-music on the page) and legal/credits.php (all of the list).
// It isn't in hbHubFarmConfig(), as the rules don't know about it: a new song shouldn't make every open game load the page again.
//
// Every song is CC0 on its page at OpenGameArt, so nobody has to be credited, but they all are. The files are made from the ones there: as MP3,
// all of them equally loud (-20 LUFS), and without the silence at the ends. A new one should be the same.
//
// mood: when it plays (musicMood() in farm.js). day and night: with the sun in the game. vines: while there are vines on the farm (chapter 9), and
// heart: from when their heart is up. ending: only once, when Niels gives the farm away at the end of chapter 10.

const HBHUB_FARM_MUSIC = [
    ['file' => 'grass.mp3', 'mood' => 'day', 'name' => 'De l\'herbe sous les pieds', 'by' => 'Komiku (Loyalty Freak Music)', 'page' => 'de-lherbe-sous-les-pieds'],
    ['file' => 'balance.mp3', 'mood' => 'day', 'name' => 'Balance', 'by' => 'Komiku (Loyalty Freak Music)', 'page' => 'balance-0'],
    ['file' => 'etirwer.mp3', 'mood' => 'day', 'name' => 'Etirwer', 'by' => 'Kistol', 'page' => 'etirwer'],
    ['file' => 'smallFire.mp3', 'mood' => 'day', 'name' => 'A Small Fire Will Do', 'by' => 'Cal McEachern', 'page' => 'a-small-fire-will-do-calming-loop'],
    ['file' => 'sunsetPlains.mp3', 'mood' => 'day', 'name' => 'Sunset Plains', 'by' => 'Yoiyami', 'page' => 'sunset-plains'],
    ['file' => 'daydream.mp3', 'mood' => 'night', 'name' => 'Daydream', 'by' => 'Adiutorium', 'page' => 'daydream'],
    ['file' => 'starlight.mp3', 'mood' => 'night', 'name' => 'Startlight, Starbright', 'by' => 'Tsorthan Grove', 'page' => 'startlight-starbright'],
    ['file' => 'aloneWithTheStars.mp3', 'mood' => 'night', 'name' => 'Alone with the Stars', 'by' => 'Tsorthan Grove', 'page' => 'alone-with-the-stars'],
    ['file' => 'moonlitClouds.mp3', 'mood' => 'night', 'name' => 'Moonlit Clouds', 'by' => 'Tsorthan Grove', 'page' => 'moonlit-clouds'],
    ['file' => 'biolumina.mp3', 'mood' => 'vines', 'name' => 'Biolumina', 'by' => 'Tsorthan Grove', 'page' => 'biolumina'],
    ['file' => 'creepyForest.mp3', 'mood' => 'vines', 'name' => 'Creepy Forest', 'by' => 'HaelDB', 'page' => 'creepy-forest-f'],
    ['file' => 'darkForest.mp3', 'mood' => 'heart', 'name' => 'Dark Forest Theme', 'by' => 'cynicmusic (The Cynic Project)', 'page' => 'dark-forest-theme'],
    ['file' => 'daisy.mp3', 'mood' => 'ending', 'name' => 'Daisy', 'by' => 'Kistol', 'page' => 'daisy'],
];

/** The songs' addresses for each mood: {day: [url, ...], night: [...], ...}. */
function hbHubFarmMusicFiles(): array
{
    $files = [];
    foreach (HBHUB_FARM_MUSIC as ['file' => $file, 'mood' => $mood]) {
        $path = '/assets/games/unit-01/music/' . $file;
        $files[$mood][] = $path . '?v=' . filemtime($_SERVER['DOCUMENT_ROOT'] . $path);
    }
    return $files;
}
