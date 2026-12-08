// Login: asks for the name first and only shows the password once a name is entered.
// Next asks the server first whether a site admin has reset that name's password (action=checkReset in login.php,
// answering {"reset": true|false}); if so the name is sent alone, and the server answers with the new password step.
// On that step, the password rules tick off as they're met, like on onboarding.
// Without JS both fields are shown at once, and the server checks for a reset when the form is sent.
(() => {
    // Not on the 2FA code step, which is a single field, or the new password step (below)
    const form = document.querySelector('.login:not(.login-totp):not(.login-reset)');
    if (!form) return;

    const name = form.querySelector('#login-name');
    const passwordStep = form.querySelector('[data-password-step]');
    const password = form.querySelector('#login-password');
    const nextBtn = form.querySelector('[data-action="next"]');
    const submitBtn = form.querySelector('[data-action="submit"]');

    function showPassword(revealed, focus = true) {
        passwordStep.hidden = !revealed;
        nextBtn.hidden = revealed;
        submitBtn.hidden = !revealed;
        if (revealed && focus) password.focus();
    }

    // Whether the name has a password reset open. False when the check fails, so the password is asked for as usual.
    async function hasReset() {
        try {
            const response = await fetch(form.action, {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: new URLSearchParams({ action: 'checkReset', name: name.value.trim() }),
            });
            if (!response.ok) return false;
            return (await response.json()).reset === true;
        } catch {
            return false;
        }
    }

    let checking = false;
    async function goNext() {
        if (checking) return;
        // Whitespace-only counts as empty
        if (name.value.trim() === '') name.value = '';
        if (!name.checkValidity()) {
            name.reportValidity();
            return;
        }
        checking = true;
        nextBtn.disabled = true;
        const reset = await hasReset();
        checking = false;
        nextBtn.disabled = false;
        if (reset) {
            // The name alone, and the server shows the new password step
            password.required = false;
            password.value = '';
            form.submit();
            return;
        }
        showPassword(true);
    }

    nextBtn.addEventListener('click', goNext);

    // Enter on the name moves on to the password instead of submitting
    name.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || !passwordStep.hidden) return;
        event.preventDefault();
        goNext();
    });

    // Log in button gets a bigger hover once a password is entered
    function updateSubmitReady() {
        submitBtn.classList.toggle('is-ready', password.value !== '');
    }
    password.addEventListener('input', updateSubmitReady);

    // Clear a server-side error once something is edited
    form.addEventListener('input', () => {
        form.querySelector('.onboarding-error')?.remove();
    });

    // Coming back with an error keeps the name, so go straight to the password
    showPassword(name.value.trim() !== '', false);
    updateSubmitReady();
})();

// The new password step, after a site admin reset the password: the rules turn green as they're met, and the second
// field has to match the first. The server checks it all again (hbHubPasswordError()), common passwords included.
(() => {
    const form = document.querySelector('.login-reset');
    if (!form) return;

    const password = form.querySelector('#login-new-password');
    const passwordConfirm = form.querySelector('#login-new-password-confirm');
    const minLength = Number(password.dataset.minLength) || 1;
    const checks = {
        length: (value) => value.length >= minLength,
        lower: (value) => /\p{Ll}/u.test(value),
        upper: (value) => /\p{Lu}/u.test(value),
        number: (value) => /\p{N}/u.test(value),
        special: (value) => /[^\p{Ll}\p{Lu}\p{N}]/u.test(value),
    };

    function update() {
        for (const [check, test] of Object.entries(checks)) {
            form.querySelector(`[data-check="${check}"]`)?.classList.toggle('is-met', test(password.value));
        }
        passwordConfirm.setCustomValidity(passwordConfirm.value === password.value ? '' : 'Adgangskoderne er ikke ens.');
    }

    form.addEventListener('input', () => {
        update();
        form.querySelector('.onboarding-error')?.remove();
    });
    update();
})();
