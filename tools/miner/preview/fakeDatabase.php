<?php
// The preview's stand-in for src/assets/php/database.php: a "database" that runs nothing and has no rows, so the game's
// page can be drawn without the real one. Every query answers as if the tables were empty.

class HbHubPreviewStatement extends PDOStatement
{
    public function execute(?array $params = null): bool { return true; }
    public function fetch(int $mode = PDO::FETCH_DEFAULT, int $cursorOrientation = PDO::FETCH_ORI_NEXT, int $cursorOffset = 0): mixed { return false; }
    public function fetchAll(int $mode = PDO::FETCH_DEFAULT, mixed ...$args): array { return []; }
    public function fetchColumn(int $column = 0): mixed { return false; }
    public function rowCount(): int { return 0; }
}

class HbHubPreviewDatabase extends PDO
{
    public function __construct() { parent::__construct('sqlite::memory:'); }
    public function prepare(string $query, array $options = []): PDOStatement|false { return new HbHubPreviewStatement(); }
    public function query(string $query, ?int $fetchMode = null, mixed ...$fetchModeArgs): PDOStatement|false { return new HbHubPreviewStatement(); }
    public function exec(string $statement): int|false { return 0; }
    public function lastInsertId(?string $name = null): string|false { return '1'; }
}

function hbHubDatabase(): PDO
{
    static $db = null;
    return $db ??= new HbHubPreviewDatabase();
}
