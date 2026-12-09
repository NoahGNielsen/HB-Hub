<?php
// The rules of Color Connect as played here, shown on the Color Connect page (games/color-connect/) and in its help
// docs (docs/games/color-connect.php). In Danish, like the docs (a public page), also on the game. The levels (board
// sizes and how many colours) are HBHUB_COLOR_CONNECT_LEVELS in assets/php/games/colorConnect/colorConnect.php, and the
// anticheat's floor is HBHUB_COLOR_CONNECT_MIN_MS_PER_SQUARE there, so change them together.
?>
<ul class="casino-rule-list" lang="da">
    <li>Forbind hvert par prikker i samme farve med en streg, og fyld hele brættet: hvert felt skal have en streg igennem sig.</li>
    <li>Stregerne går op, ned, til venstre og til højre, aldrig på skrå, og de må ikke krydse hinanden eller gå gennem en anden farves prik.</li>
    <li>Vælg et niveau: Easy er 5&times;5 felter med 4 eller 5 farver, Medium 7&times;7 med 6 eller 7, Hard 9&times;9 med 8 til 10 og Expert 12&times;12 med 11 til 14. Hver opgave kan løses, og enhver løsning, der forbinder alle par og fylder brættet, tæller.</li>
    <li>Træk fra en prik for at tegne en streg. Trækker du tilbage over stregen, bliver den kortere, og starter du på midten af en streg, fortsætter du derfra. En streg kan ikke tegnes hen over en anden streg: den anden skal gøres kortere eller fjernes først.</li>
    <li>Med tastaturet: flyt rundt med piletasterne, og tryk <kbd>Mellemrum</kbd> eller <kbd>Enter</kbd> på en prik eller streg for at tegne med piletasterne. Tryk igen (eller <kbd>Esc</kbd>) for at stoppe.</li>
    <li>Sidder du fast? Hint tegner hele stregen for den farve, du sidst tegnede (eller en tilfældig) som i HB Hubs løsning. Undo (<kbd>Ctrl</kbd> + <kbd>Z</kbd>) tager din sidste streg tilbage, og Clear tømmer brættet. Kan du ikke skelne farverne, sætter Letters et bogstav på hver prik.</li>
    <li>Uret er HB Hubs eget og kører kun, mens siden er på skærmen, og spillet ikke er sat på pause. Dine streger bliver gemt i denne browser, så du kan lukke siden og fortsætte senere.</li>
    <li>En opgave løst uden et hint kommer på <a href="/games/color-connect/leaderboard">ranglisten</a> for sit niveau. En med et hint tæller som løst, men ikke dér, og det samme gør en, der er løst hurtigere, end et menneske kan tegne den (mindre end 75 millisekunder per felt på brættet: ingen løsere eller scripts). At starte et nyt spil afslutter det, du var i gang med.</li>
</ul>
