<?php
// Whether Tetris Climb's tables are in the database yet: migrations are run by hand, apart from the deploy, and the Games
// home and the nightly clean-up shouldn't break in between (as battleships/available.php).
function hbHubClimbAvailable(PDO $db): bool
{
    static $available = null;
    return $available ??= (int) $db->query("SELECT COUNT(*) FROM information_schema.tables
        WHERE table_schema = DATABASE()
        AND table_name IN ('HBHub-ClimbRooms', 'HBHub-ClimbSeats', 'HBHub-ClimbResults')")->fetchColumn() === 3;
}
