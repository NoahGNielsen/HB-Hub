<?php
// Schema migrations are applied separately from the site deployment.
function hbHubBattleshipsAvailable(PDO $db): bool
{
    static $available = null;
    return $available ??= (int) $db->query("SELECT COUNT(*) FROM information_schema.tables
        WHERE table_schema = DATABASE()
        AND table_name IN ('HBHub-BattleshipsRooms', 'HBHub-BattleshipsSeats')")->fetchColumn() === 2;
}
