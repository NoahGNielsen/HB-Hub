-- Every Iron Universe run on the live database, for checking the Anomaly sims against real play (tools/miner/README.md).
-- Read only: one SELECT, nothing is changed. Run it in phpMyAdmin (SQL tab) and export or paste the rows.
--
-- runKind  finished: from the player's record ('anomalies'): hours = their best time, from start to the goal
--          active:   the run they're in now ('anomaly'): hours = from its start to its last save
--          saved:    a run put aside ('saved'): hours = from its start to when it was put aside (its clock runs on
--                    meanwhile, and it catches up as time away when they go back in)
-- runOre   the ore mined in the run so far (what the goal counts); goal = the goal stored in the run (3e20 from 14 Dec
--          2026; 1e21 if started on main before, 2e23 if started on dev for a day; a stored goal goes down at the next check)
-- clicks, comets: in the run, as a hint of how much of it was played online (3 clicks a second = 10,800 an hour)
-- hoursSinceSave: how long ago the save was written (the run hasn't moved since)
-- startedUtc: when the run started (UTC), from its start tick

SELECT _utf8mb4'finished' COLLATE utf8mb4_bin AS runKind, s.userId, u.userName, k.anomalyKey, NULL AS startedUtc,
       ROUND(JSON_EXTRACT(s.saveState, CONCAT('$.anomalies."', k.anomalyKey, '".best')) / 3600000, 1) AS hours,
       NULL AS runOre, NULL AS goal,
       JSON_EXTRACT(s.saveState, CONCAT('$.anomalies."', k.anomalyKey, '".done')) AS timesDone,
       JSON_EXTRACT(s.saveState, CONCAT('$.anomalies."', k.anomalyKey, '".engine')) AS engineNumber,
       JSON_EXTRACT(s.saveState, '$.engineStage') AS engineStageNow,
       NULL AS clicks, NULL AS comets, NULL AS upgrades,
       ROUND(TIMESTAMPDIFF(MINUTE, s.saveUpdatedTimestamp, UTC_TIMESTAMP()) / 60, 1) AS hoursSinceSave
FROM `HBHub-MinerSaves` s
JOIN `HBHub-Users` u ON u.userId = s.userId
CROSS JOIN JSON_TABLE(JSON_KEYS(s.saveState, '$.anomalies'), '$[*]' COLUMNS (anomalyKey VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PATH '$')) k
WHERE k.anomalyKey LIKE '%ironUniverse%'

UNION ALL

SELECT _utf8mb4'active' COLLATE utf8mb4_bin, s.userId, u.userName, JSON_UNQUOTE(JSON_EXTRACT(s.saveState, '$.lastAnomaly')),
       CONVERT_TZ(FROM_UNIXTIME(JSON_EXTRACT(s.saveState, '$.anomaly.started') / 1000), @@session.time_zone, '+00:00'),
       ROUND((JSON_EXTRACT(s.saveState, '$.anomaly.state.tick') - JSON_EXTRACT(s.saveState, '$.anomaly.started')) / 3600000, 1),
       JSON_EXTRACT(s.saveState, '$.anomaly.state.runOre'),
       JSON_EXTRACT(s.saveState, '$.anomaly.goal'),
       NULL, NULL,
       JSON_EXTRACT(s.saveState, '$.anomaly.state.engineStage'),
       JSON_EXTRACT(s.saveState, '$.anomaly.state.clicks'),
       JSON_EXTRACT(s.saveState, '$.anomaly.state.comets'),
       JSON_LENGTH(JSON_EXTRACT(s.saveState, '$.anomaly.state.upgrades')),
       ROUND(TIMESTAMPDIFF(MINUTE, s.saveUpdatedTimestamp, UTC_TIMESTAMP()) / 60, 1)
FROM `HBHub-MinerSaves` s
JOIN `HBHub-Users` u ON u.userId = s.userId
WHERE JSON_CONTAINS(JSON_EXTRACT(s.saveState, '$.anomaly.mods'), '"ironUniverse"')

UNION ALL

SELECT _utf8mb4'saved' COLLATE utf8mb4_bin, s.userId, u.userName, k.anomalyKey,
       CONVERT_TZ(FROM_UNIXTIME(JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".started')) / 1000), @@session.time_zone, '+00:00'),
       ROUND((JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".state.tick'))
            - JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".started'))) / 3600000, 1),
       JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".state.runOre')),
       JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".goal')),
       NULL, NULL,
       JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".state.engineStage')),
       JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".state.clicks')),
       JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".state.comets')),
       JSON_LENGTH(JSON_EXTRACT(s.saveState, CONCAT('$.saved."', k.anomalyKey, '".state.upgrades'))),
       ROUND(TIMESTAMPDIFF(MINUTE, s.saveUpdatedTimestamp, UTC_TIMESTAMP()) / 60, 1)
FROM `HBHub-MinerSaves` s
JOIN `HBHub-Users` u ON u.userId = s.userId
CROSS JOIN JSON_TABLE(JSON_KEYS(s.saveState, '$.saved'), '$[*]' COLUMNS (anomalyKey VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PATH '$')) k
WHERE k.anomalyKey LIKE '%ironUniverse%'

ORDER BY runKind, hours DESC;
