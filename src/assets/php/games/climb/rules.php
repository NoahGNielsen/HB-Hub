<?php
// The rules of Tetris Climb, shown in its lobby, in the game and in the help docs (docs/games/tetris-climb.php). In
// Danish, like the docs (a public page), also in the game; buttons and the checkpoints keep the English names the game
// shows them by. The numbers are climb.php's and game.php's own. Needs game.php (room.php has it).
$climbMeters = static fn(int $cm): string => rtrim(rtrim(number_format($cm / 100, 1, ',', '.'), '0'), ',') . ' m';
?>
<ul class="casino-rule-list" lang="da">
    <li>
        Alle spiller Tetris i hver sin brønd med de samme brikker i samme rækkefølge. Den, der når højest op, før tiden er
        gået, vinder. Når din brønd bliver fuld, er du ude, men du beholder din højde.
    </li>
    <li>
        <strong>Klatring:</strong> 1, 2, 3 eller 4 linjer på én gang løfter dig
        <?= implode(', ', array_map($climbMeters, array_slice(HBHUB_CLIMB_LINE_CM, 1, 3))) ?> eller <?= $climbMeters(HBHUB_CLIMB_LINE_CM[4]) ?>.
        Spins (også T-spins) giver mere: <?= implode(', ', array_map($climbMeters, array_slice(HBHUB_CLIMB_SPIN_CM, 1, 2))) ?> eller
        <?= $climbMeters(HBHUB_CLIMB_SPIN_CM[3]) ?> for 1-3 linjer. To svære i træk (fire linjer eller spins, uden almindelige linjer
        imellem) giver halvanden gang så meget, og tømmer du hele brønden, får du <?= $climbMeters(HBHUB_CLIMB_FULL_CM) ?> oveni.
    </li>
    <li>
        <strong>Combo:</strong> Rydder du linjer med flere brikker i træk, giver hver af dem
        <?= $climbMeters(HBHUB_CLIMB_COMBO_CM) ?> mere end den før.
    </li>
    <li>
        <strong>Rubble:</strong> Dine linjer sender også rækker af murbrokker med ét hul i til en tilfældig modstander:
        <?= HBHUB_CLIMB_LINE_RUBBLE[2] ?>, <?= HBHUB_CLIMB_LINE_RUBBLE[3] ?> eller <?= HBHUB_CLIMB_LINE_RUBBLE[4] ?> for 2, 3 eller 4 linjer, og
        <?= HBHUB_CLIMB_SPIN_RUBBLE[1] ?>, <?= HBHUB_CLIMB_SPIN_RUBBLE[2] ?> eller <?= HBHUB_CLIMB_SPIN_RUBBLE[3] ?> for spins med 1-3 linjer. To svære i træk giver én
        mere, hver anden linje i en combo giver én mere (højst <?= HBHUB_CLIMB_COMBO_RUBBLE_MAX ?>), og en tom brønd giver <?= HBHUB_CLIMB_FULL_RUBBLE ?>.
    </li>
    <li>
        <strong>Forsvar:</strong> Rubble på vej til dig står i søjlen ved siden af brønden, i farven på den, der sendte det.
        Det venter i mindst <?= number_format(HBHUB_CLIMB_WARN_TICKS * HBHUB_BLOCKFALL_TICK_MS / 1000, 1, ',', '.') ?> sekunder og kommer op, når du sætter en brik
        uden at rydde noget (højst <?= HBHUB_CLIMB_RISE_MAX ?> rækker pr. brik). De rækker, du selv sender, fjerner først det, der er på vej til dig, og kun
        resten når frem til en modstander. Hver række, der rammer dig, trækker dig <?= $climbMeters(HBHUB_CLIMB_SLIP_CM) ?> ned.
    </li>
    <li>
        <strong>Checkpoints:</strong> Ved <?= implode(', ', array_map($climbMeters, array_slice(HBHUB_CLIMB_FLOORS, 1, -1))) ?> og
        <?= $climbMeters(HBHUB_CLIMB_FLOORS[array_key_last(HBHUB_CLIMB_FLOORS)]) ?> er der et checkpoint. Du falder aldrig ned under det sidste, du har nået.
        Brikkerne falder hurtigere for hvert checkpoint og hvert minut. Det er dit højeste punkt, der tæller til sidst.
    </li>
    <li>
        Mister du forbindelsen, spiller din side videre og melder tilbage, når den er der igen. Du kan også genindlæse siden og
        fortsætte. Er du væk i mere end <?= intdiv(HBHUB_CLIMB_GONE_MS, 1000) ?> sekunder, er du ude og kommer efter alle, der blev. Spillet kan ikke
        holdes på pause.
    </li>
    <li>
        Er I kun én, kan værten tilføje bots. En runde med en bot er øvelse og tæller hverken for rekorder eller ranglisten.
        Der er rekorder for hver længde runde.
    </li>
</ul>
