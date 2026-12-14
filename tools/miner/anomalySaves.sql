-- Real saves for the Anomaly level sim (sim/levels.mjs, tools/miner/README.md "Anomaly levels"): every save on the live
-- database whose Tier I Anomalies are open (250 Strange Matter earned), strongest first, with no names. Read only: one
-- SELECT, nothing is changed. Run it in phpMyAdmin (SQL tab) on the main site's database, then Export the result as
-- JSON into tools/miner/sim/saves/ (gitignored, never committed): levels.mjs reads phpMyAdmin's JSON export, or a file
-- with a list of these rows, and picks the top, middle and newest-to-Tier-I saves from it.
--
-- place          1 for the most Strange Matter earned
-- strangeEarned  Strange Matter ever earned (Tier I opens at 250)
-- skills         skills learned (Tier II needs the Theory of Everything)
-- anomaliesDone  Anomalies and stacks finished
-- saveState      the whole save, as the game keeps it

SELECT ROW_NUMBER() OVER (ORDER BY s.saveStrangeMatter DESC, s.saveOreAllTime DESC) AS place,
       s.saveStrangeMatter AS strangeEarned,
       s.saveSkills AS skills,
       JSON_LENGTH(s.saveState, '$.anomalies') AS anomaliesDone,
       s.saveState
FROM `HBHub-MinerSaves` s
WHERE s.saveStrangeMatter >= 250
ORDER BY place;
