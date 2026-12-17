<?php
// Login (/login): the name, then the password (login.js shows one at a time), then the 2FA code when it's on
// (loginCheckDB.php). When a site admin has reset the password (assets/php/passwordReset.php), the name leads to a
// step for choosing a new password instead, which logs them in once it's saved.
// Checked here as well as in header.php, so nobody logs in while the site is in maintenance mode
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/maintenance.php';
$hbHubSessionOptional = true; // has to work without being logged in
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/session.php';
$siteConfig = require dirname($_SERVER['DOCUMENT_ROOT']) . '/hbHubSiteConfig.php';

// Already logged in, so go straight to where they were headed
if ($hbHubUser !== null) {
    header('Location: ' . hbHubReturnPath(), true, 302);
    exit;
}

require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/loginCheckDB.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/passwordReset.php';
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/password.php';
[$loginAttemptsMax, $loginLockoutMinutes] = hbHubLoginLimits($siteConfig);
$loginPasswordPolicy = hbHubPasswordPolicy($siteConfig);

$loginName = '';
$loginError = null;
// A site admin reset the password of the name typed (assets/php/passwordReset.php), so the page asks for a new
// password instead: ['userId', 'userName', 'minutesLeft'] from hbHubPasswordResetFind(), null otherwise
$loginReset = null;
$loginResetExpired = 'Tiden til at vælge en ny adgangskode er gået. Bed en admin om at nulstille den igen.';

// "Log in with Discord" under the form, when it's set up (assets/php/discord.php). /discord sends the browser back
// here with ?discord=<why> when it didn't work.
require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/discord.php';
$loginHasDiscord = hbHubDiscordClient($siteConfig) !== null;
$loginError = match ($_SERVER['REQUEST_METHOD'] === 'GET' ? ($_GET['discord'] ?? null) : null) {
    'notLinked' => 'Den Discord-konto er ikke koblet til en HB Hub-konto. Log ind med dit navn og din adgangskode, og kobl Discord til under dine indstillinger.',
    'banned' => 'Denne konto er blevet udelukket.',
    'failed' => 'Det virkede ikke at logge ind med Discord. Prøv igen.',
    'expired' => 'Det tog for lang tid. Prøv at logge ind med Discord igen.',
    default => null,
};

/**
 * The same way back to the frontpage on the password, reset and two-factor forms.
 */
function loginHeading(string $title): void
{
    ?>
    <div class="login-heading">
        <a href="/" aria-label="HB Hub, forside"><img src="/assets/images/favicon.svg" alt="" width="46" height="46"></a>
        <h1><?= htmlspecialchars($title) ?></h1>
    </div>
    <?php
}

/**
 * Logged in, so on to where they were headed with the "welcome back" toast ($toast, a key in HBHUB_TOASTS).
 */
function loginDone(string $toast = 'login'): never
{
    require_once $_SERVER['DOCUMENT_ROOT'] . '/assets/php/toast.php';
    hbHubSetToast($toast);
    header('Location: ' . hbHubReturnPath(), true, 303);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? null) === 'cancelTotp') {
    // "Use another account" on the 2FA step
    loginCancelPending();
    header('Location: /login' . hbHubReturnQuery(), true, 303);
    exit;
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST' && array_key_exists('code', $_POST)) {
    // The 2FA code, after the right password
    $loginError = loginCheckTotp($_POST['code'], $loginAttemptsMax, $loginLockoutMinutes);
    if ($loginError === null) {
        loginDone();
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? null) === 'checkReset') {
    // login.js asks this when Next is pressed on the name: {"reset": true} when a site admin has reset its password,
    // so it sends the name alone and gets the new password step below. The same false for a name that doesn't exist.
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    $checkName = is_string($_POST['name'] ?? null) ? trim($_POST['name']) : '';
    echo json_encode(['reset' => hbHubPasswordResetFind($checkName) !== null]);
    exit;
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? null) === 'resetPassword') {
    // The new password, from the step below. Saved, then logged in with it like any other login (2FA still asks for its code).
    $loginName = is_string($_POST['name'] ?? null) ? trim($_POST['name']) : '';
    $newPassword = is_string($_POST['newPassword'] ?? null) ? $_POST['newPassword'] : '';
    $newPasswordConfirm = is_string($_POST['newPasswordConfirm'] ?? null) ? $_POST['newPasswordConfirm'] : '';
    $loginReset = hbHubPasswordResetFind($loginName);
    if ($loginReset === null) {
        $loginError = $loginResetExpired;
    } else {
        $loginError = hbHubPasswordError($newPassword, $newPasswordConfirm, $loginPasswordPolicy, danish: true);
        if ($loginError === null) {
            $resetResult = hbHubPasswordResetFinish($loginName, $newPassword);
            if ($resetResult === 'failed') {
                $loginError = 'Noget gik galt, da din nye adgangskode skulle gemmes. Prøv igen.';
            } else {
                // Saved (or the time ran out meanwhile): either way the ordinary login shows what happens next
                $loginReset = null;
                if ($resetResult === 'expired') {
                    $loginError = $loginResetExpired;
                } else {
                    $loginError = loginCheckDB($loginName, $newPassword, $loginAttemptsMax, $loginLockoutMinutes, $loginNeedsTotp);
                    if ($loginError === null && $loginNeedsTotp) {
                        header('Location: /login' . hbHubReturnQuery(), true, 303);
                        exit;
                    }
                    if ($loginError === null) {
                        loginDone('passwordReset');
                    }
                    // Banned, or the database failed: the new password is saved, so the message shows with the ordinary login
                }
            }
        }
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $loginName = is_string($_POST['name'] ?? null) ? trim($_POST['name']) : '';
    $password = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
    // A reset password: on to the new password step instead. login.js sends the name alone for it (checkReset above);
    // without JS both fields are sent, and whatever was typed as the password is ignored.
    $loginReset = hbHubPasswordResetFind($loginName);

    if ($loginReset !== null) {
        // The new password step below
    } elseif ($loginName === '' || $password === '') {
        $loginError = 'Skriv dit navn og din adgangskode.';
    } elseif (mb_strlen($loginName) > 35 || strlen($password) > 72) {
        // Longer than the userName column / what onboarding allows, so it can't match an account
        $loginError = 'Forkert navn eller adgangskode.';
    } else {
        $loginError = loginCheckDB($loginName, $password, $loginAttemptsMax, $loginLockoutMinutes, $loginNeedsTotp);
        if ($loginError === null && $loginNeedsTotp) {
            // On to the 2FA step, as a GET so reloading doesn't send the password again
            header('Location: /login' . hbHubReturnQuery(), true, 303);
            exit;
        }
        if ($loginError === null) {
            loginDone();
        }
    }
}

// The right password was entered and the 2FA code is next
$loginIsTotpStep = $loginReset === null && loginPendingUserId() !== null;
?>
<!DOCTYPE html>
<html lang="da">
<head>
    <?php $headerLocale = 'da_DK'; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/header.php'; ?>
    <link rel="stylesheet" href="/assets/css/userMgmt.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/css/userMgmt.css') ?>">
    <script src="/assets/js/login.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/assets/js/login.js') ?>" defer></script>
    <title>Log ind - HB Hub</title>
    <meta name="description" content="Log ind på HB Hub, den elevlavede chat-, casino- og spilside for HANSENBERG Tekniske Gymnasium (HTX): din klassechat, private beskeder, legechips og spil.">
</head>
<body>
    <a class="skip-link" href="#main-content">Spring til indhold</a>
    <main id="main-content" tabindex="-1">
        <?php if ($loginReset !== null): ?>
        <?php
        $resetMin = $loginPasswordPolicy['minLength'];
        $resetCharTypes = $loginPasswordPolicy['charTypes'];
        ?>
        <!-- A site admin reset the password: choosing a new one. login.js ticks off the rules as they're met. -->
        <form class="login login-reset" action="/login<?= htmlspecialchars(hbHubReturnQuery()) ?>" method="post">
            <?php loginHeading('Vælg en ny adgangskode'); ?>
            <input type="hidden" name="action" value="resetPassword">
            <!-- A username field too, so a password manager saves the new password under the right name -->
            <input type="text" name="name" value="<?= htmlspecialchars($loginReset['userName']) ?>" autocomplete="username" readonly hidden>

            <p class="login-reset-intro">
                En admin har nulstillet adgangskoden til <strong><?= htmlspecialchars($loginReset['userName']) ?></strong>.
                Vælg en ny herunder. Du har <?= $loginReset['minutesLeft'] ?> <?= $loginReset['minutesLeft'] === 1 ? 'minut' : 'minutter' ?> til det.
            </p>

            <div class="login-hash-notice" role="note">
                <p class="login-hash-notice-title">Vi kan ikke se din adgangskode, hverken nu eller senere</p>
                <p>
                    Din adgangskode gemmes kun som en hash: en envejskode, der ikke kan regnes tilbage til selve adgangskoden.
                    Hverken vi eller nogen anden admin kan se den, finde den frem eller sende den til dig.
                </p>
                <p><strong>Vælg derfor en adgangskode, du kan huske</strong>, men som andre ikke kan gætte.</p>
            </div>

            <section class="onboarding-step" aria-labelledby="login-reset-q">
                <h2 id="login-reset-q">Hvad skal din nye adgangskode være?</h2>
                <div class="onboarding-field">
                    <label for="login-new-password">Ny adgangskode</label>
                    <div class="onboarding-input-wrap">
                        <input type="password" id="login-new-password" name="newPassword" minlength="<?= $resetMin ?>" maxlength="72" required autocomplete="new-password"
                               aria-describedby="login-reset-rules" data-min-length="<?= $resetMin ?>">
                    </div>
                </div>
                <div class="onboarding-field">
                    <label for="login-new-password-confirm">Gentag adgangskode</label>
                    <div class="onboarding-input-wrap">
                        <input type="password" id="login-new-password-confirm" name="newPasswordConfirm" maxlength="72" required autocomplete="new-password">
                    </div>
                </div>
                <!-- The same rules as onboarding's (hbHubPasswordPolicy()) -->
                <div id="login-reset-rules"<?= $resetMin > 1 || $resetCharTypes > 0 ? '' : ' hidden' ?>>
                    <?php if ($resetMin > 1): ?>
                    <ul class="onboarding-checklist">
                        <li data-check="length">Mindst <?= $resetMin ?> tegn</li>
                    </ul>
                    <?php endif; ?>
                    <?php if ($resetCharTypes > 0): ?>
                    <p class="onboarding-hint"><?= $resetCharTypes === 4 ? 'Alle disse:' : "Mindst $resetCharTypes af disse:" ?></p>
                    <ul class="onboarding-checklist">
                        <li data-check="lower">Lille bogstav (a-z)</li>
                        <li data-check="upper">Stort bogstav (A-Z)</li>
                        <li data-check="number">Tal (0-9)</li>
                        <li data-check="special">Specialtegn (!, ?, # ...)</li>
                    </ul>
                    <?php endif; ?>
                </div>
            </section>

            <?php if ($loginError !== null): ?>
                <p class="onboarding-error" role="alert"><?= htmlspecialchars($loginError) ?></p>
            <?php endif; ?>

            <div class="onboarding-nav">
                <a class="onboarding-btn" href="/login<?= htmlspecialchars(hbHubReturnQuery()) ?>">Annuller</a>
                <button type="submit" class="onboarding-btn onboarding-btn-primary">Gem og log ind</button>
            </div>
        </form>
        <?php elseif ($loginIsTotpStep): ?>
        <form class="login login-totp" action="/login<?= htmlspecialchars(hbHubReturnQuery()) ?>" method="post">
            <?php loginHeading('Totrinslogin'); ?>

            <section class="onboarding-step" aria-labelledby="login-q3">
                <h2 id="login-q3"><label for="login-code">Skriv koden fra din godkendelsesapp</label></h2>
                <div class="onboarding-input-wrap">
                    <input type="text" id="login-code" name="code" inputmode="numeric" pattern="[0-9 ]*" maxlength="7" required
                           autocomplete="one-time-code" aria-describedby="login-code-hint">
                </div>
                <p class="onboarding-hint" id="login-code-hint">Den 6-cifrede kode til HB Hub. Den skifter hvert 30. sekund.</p>
            </section>

            <?php if ($loginError !== null): ?>
                <p class="onboarding-error" role="alert"><?= htmlspecialchars($loginError) ?></p>
            <?php endif; ?>

            <div class="onboarding-nav">
                <!-- Belongs to the form below this one, so pressing Enter in the code field logs in instead -->
                <button type="submit" class="onboarding-btn" form="login-cancel-totp">Brug en anden konto</button>
                <button type="submit" class="onboarding-btn onboarding-btn-primary">Log ind</button>
            </div>
        </form>
        <form id="login-cancel-totp" action="/login<?= htmlspecialchars(hbHubReturnQuery()) ?>" method="post" hidden>
            <input type="hidden" name="action" value="cancelTotp">
        </form>
        <?php else: ?>
        <form class="login" action="/login<?= htmlspecialchars(hbHubReturnQuery()) ?>" method="post">
            <?php loginHeading('Velkommen tilbage!'); ?>

            <section class="onboarding-step" aria-labelledby="login-q1">
                <h2 id="login-q1"><label for="login-name">Hvad er dit brugernavn?</label></h2>
                <div class="onboarding-input-wrap">
                    <input type="text" id="login-name" name="name" maxlength="35" required autocomplete="username" aria-describedby="login-name-about"
                           value="<?= htmlspecialchars($loginName) ?>">
                </div>
            </section>

            <section class="onboarding-step onboarding-reveal" aria-labelledby="login-q2" data-password-step>
                <h2 id="login-q2"><label for="login-password">Hvad er din adgangskode?</label></h2>
                <div class="onboarding-input-wrap">
                    <input type="password" id="login-password" name="password" maxlength="72" required autocomplete="current-password">
                </div>
                <!-- There's no reset by email (accounts have none), so it says who to ask: an admin resets it on /admin/user,
                     and then the name leads to choosing a new password here (assets/php/passwordReset.php) -->
                <details class="login-forgot">
                    <summary>Glemt adgangskode?</summary>
                    <p>
                        Tag fat i Noah eller August Stender fra 3.G, så nulstiller vi din adgangskode. Fang os på skolen, eller
                        skriv til os på Studie+: <strong>Noah Gaj Nedergaard Nielsen - HTX</strong> eller
                        <strong>August Qvick Stender - HTX</strong>.
                    </p>
                </details>
            </section>

            <?php if ($loginError !== null): ?>
                <p class="onboarding-error" role="alert"><?= htmlspecialchars($loginError) ?></p>
            <?php endif; ?>

            <div class="onboarding-nav">
                <button type="button" class="onboarding-btn onboarding-btn-primary" data-action="next" hidden>Næste</button>
                <button type="submit" class="onboarding-btn onboarding-btn-primary" data-action="submit">Log ind</button>
            </div>

            <?php if ($loginHasDiscord): ?>
                <p class="userMgmt-or"><span>eller</span></p>
                <!-- Belongs to the form below this one, so it doesn't need the name and password -->
                <button type="submit" class="onboarding-btn userMgmt-discord" form="login-discord"><?= hbHubDiscordLogo() ?>Log ind med Discord</button>
            <?php endif; ?>

            <p class="userMgmt-switch">Ny her? <a href="/onboarding<?= htmlspecialchars(hbHubReturnQuery()) ?>">Opret en konto!</a></p>
        </form>
        <?php if ($loginHasDiscord): ?>
        <form id="login-discord" action="/discord<?= htmlspecialchars(hbHubReturnQuery()) ?>" method="post" hidden>
            <input type="hidden" name="action" value="login">
        </form>
        <?php endif; ?>
        <?php endif; ?>
    </main>
    <?php $hbHubShowSiteFooter = true; include $_SERVER['DOCUMENT_ROOT'] . '/assets/php/footer.php'; ?>
</body>
</html>
