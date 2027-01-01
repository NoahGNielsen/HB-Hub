// Onboarding: shows one question at a time with Back/Next.
// Without JS the form still works as one long page.
// Which questions exist and how strict they are comes from the site config, via the markup.
// After "Sign up with Discord", data-discord-avatar on the form is where the Discord picture to start with is.
(() => {
    const form = document.querySelector('.onboarding');
    if (!form) return;

    const steps = [...form.querySelectorAll('.onboarding-step')];
    const progress = form.querySelector('.onboarding-progress');
    const counter = form.querySelector('.onboarding-counter');
    const progressSegments = [...form.querySelectorAll('.onboarding-progress-steps li')];
    const backBtn = form.querySelector('[data-action="back"]');
    const nextBtn = form.querySelector('[data-action="next"]');
    const submitBtn = form.querySelector('[data-action="submit"]');

    const nameInput = form.querySelector('#onboarding-name');
    const nameEmailWarning = form.querySelector('[data-name-email-warning]');

    // Year and field of study are radio buttons drawn as tiles
    const yearInputs = [...form.querySelectorAll('input[name="year"]')];
    const classField = form.querySelector('[data-class-field]');
    const classInputs = [...classField.querySelectorAll('input[name="class"]')];

    // The picture and description steps can be turned off, so these may be null
    const avatarInput = form.querySelector('#onboarding-avatar');
    const description = form.querySelector('#onboarding-description');

    const password = form.querySelector('#onboarding-password');
    const passwordConfirm = form.querySelector('#onboarding-password-confirm');

    let current = 0;

    // Returns the first field in a step that isn't valid, or null
    function firstInvalidField(step) {
        for (const field of step.querySelectorAll('input, select, textarea')) {
            // Whitespace-only counts as empty
            if (field.matches('input[type="text"], textarea') && field.value.trim() === '') field.value = '';
            if (field === description) checkDescription();
            if (!field.checkValidity()) return field;
        }
        return null;
    }

    function showStep(index, focus = true) {
        current = index;
        steps.forEach((step, i) => { step.hidden = i !== index; });

        const isLast = index === steps.length - 1;
        backBtn.hidden = index === 0;
        nextBtn.hidden = isLast;
        submitBtn.hidden = !isLast;
        updateNextLabel();

        counter.textContent = `Trin ${index + 1} af ${steps.length}`;
        progressSegments.forEach((segment, i) => {
            segment.classList.toggle('is-done', i < index);
            segment.classList.toggle('is-current', i === index);
        });
        if (steps[index].contains(password)) loadCommonPasswords();

        if (focus) steps[index].querySelector('input, select, textarea')?.focus();
    }

    function goNext() {
        const invalid = firstInvalidField(steps[current]);
        if (invalid) {
            invalid.reportValidity();
            return;
        }
        if (current < steps.length - 1) showStep(current + 1);
    }

    // Optional picture and description steps read "Skip" until they're filled in
    function updateNextLabel() {
        const step = steps[current];
        const skippable = (avatarInput && step.contains(avatarInput) && !avatarInput.required && avatarInput.files.length === 0)
            || (description && step.contains(description) && !description.required && description.value.trim() === '');
        nextBtn.textContent = skippable ? 'Spring over' : 'Næste';
    }

    backBtn.addEventListener('click', () => {
        if (current > 0) showStep(current - 1);
    });
    nextBtn.addEventListener('click', goNext);

    // Enter moves to the next question instead of submitting the whole form
    form.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || event.target.matches('textarea, button, input[type="file"]')) return;
        if (current < steps.length - 1) {
            event.preventDefault();
            goNext();
        }
    });

    form.addEventListener('submit', (event) => {
        const invalidIndex = steps.findIndex((step) => firstInvalidField(step));
        if (invalidIndex === -1) return;
        event.preventDefault();
        showStep(invalidIndex, false);
        firstInvalidField(steps[invalidIndex]).reportValidity();
    });

    // The field of study is only asked for once 1., 2. or 3. year is picked, not for Not HTX.
    // Turned off otherwise, so it isn't checked or sent.
    function updateClassField() {
        const year = yearInputs.find((input) => input.checked)?.value ?? '';
        const isHtx = year !== '' && year !== 'none';
        classField.hidden = !isHtx;
        for (const input of classInputs) {
            input.disabled = !isHtx;
            input.required = isHtx;
        }
    }
    for (const input of yearInputs) {
        input.addEventListener('change', () => {
            updateClassField();
            if (!classField.hidden && !classInputs.some((classInput) => classInput.checked)) classInputs[0].focus();
        });
    }

    // Picture preview (data: URL, since the CSP doesn't allow blob: images)
    if (avatarInput) {
        const avatarPreview = form.querySelector('.onboarding-avatar-preview');
        const avatarDefaultSrc = avatarPreview.getAttribute('src');
        const avatarRemoveBtn = form.querySelector('[data-action="remove-avatar"]');
        const avatarError = form.querySelector('[data-avatar-error]');
        const avatarTypes = avatarInput.accept.split(',');
        const avatarMaxBytes = Number(avatarInput.dataset.maxBytes);

        const resetAvatar = () => {
            avatarInput.value = '';
            avatarPreview.src = avatarDefaultSrc;
            avatarPreview.classList.add('is-placeholder');
            avatarRemoveBtn.hidden = true;
            updateNextLabel();
        };

        const showAvatarError = (message) => {
            avatarError.textContent = message;
            avatarError.hidden = message === '';
        };

        avatarInput.addEventListener('change', () => {
            const file = avatarInput.files[0];
            showAvatarError('');
            if (!file) {
                resetAvatar();
                return;
            }
            if (!avatarTypes.includes(file.type)) {
                resetAvatar();
                showAvatarError('Upload et billede i PNG, JPEG, GIF eller WebP.');
                return;
            }
            if (file.size > avatarMaxBytes) {
                resetAvatar();
                showAvatarError(`Billedet er for stort. Vælg et under ${avatarInput.dataset.maxLabel}.`);
                return;
            }

            const reader = new FileReader();
            reader.addEventListener('load', () => {
                avatarPreview.src = reader.result;
                avatarPreview.classList.remove('is-placeholder');
            });
            reader.readAsDataURL(file);
            avatarRemoveBtn.hidden = false;
            updateNextLabel();
        });

        avatarRemoveBtn.addEventListener('click', () => {
            resetAvatar();
            showAvatarError('');
            avatarInput.focus();
        });

        // Signed up with Discord: start with its picture, put in the file input as if it had been chosen, so it's
        // sent, checked and can be removed or swapped like any other. Left out quietly when it can't be fetched.
        if (form.dataset.discordAvatar) {
            fetch(form.dataset.discordAvatar)
                .then((response) => (response.ok ? response.blob() : Promise.reject(response.status)))
                .then((blob) => {
                    if (avatarInput.files.length > 0 || !avatarTypes.includes(blob.type) || blob.size > avatarMaxBytes) return;
                    const transfer = new DataTransfer();
                    transfer.items.add(new File([blob], `discord.${blob.type.split('/')[1]}`, { type: blob.type }));
                    avatarInput.files = transfer.files;
                    avatarInput.dispatchEvent(new Event('change'));
                })
                .catch(() => {});
        }
    }

    // A required description has a minimum length (minlength alone isn't checked on prefilled values)
    function checkDescription() {
        const minLength = Number(description.dataset.minLength) || 0;
        const length = description.value.trim().length;
        description.setCustomValidity(length > 0 && length < minLength ? `Skriv mindst ${minLength} tegn.` : '');
    }
    description?.addEventListener('input', () => {
        checkDescription();
        updateNextLabel();
    });

    // People kept typing their email as their name (and browsers suggest one here), so say so while they type.
    // Same pattern as hbHubLooksLikeEmail() in account.php, which checks it again on the server.
    function checkName() {
        const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(nameInput.value.trim());
        nameEmailWarning.hidden = !isEmail;
        nameTakenError.hidden = isEmail || !nameTaken;
        let message = '';
        if (isEmail) message = 'Det ligner en e-mailadresse. Vælg et navn eller kælenavn i stedet.';
        else if (nameTaken) message = 'Det navn er allerede taget. Vælg et andet.';
        nameInput.setCustomValidity(message);
    }

    // Half a second after they stop typing, ask the server whether the name is taken (GET /onboarding?checkName=).
    // Only a hint - the server checks again when the account is made. Upper/lowercase doesn't matter, like on the server.
    const nameTakenError = form.querySelector('[data-name-taken-error]');
    let nameTaken = false;
    let nameCheckTimer = null;
    let nameCheckAbort = null;

    function scheduleNameCheck() {
        clearTimeout(nameCheckTimer);
        nameCheckAbort?.abort();
        nameTaken = false; // not known for what they typed now, so it doesn't block Next meanwhile
        checkName();

        const name = nameInput.value.trim();
        if (name === '' || !nameEmailWarning.hidden) return;
        nameCheckTimer = setTimeout(() => {
            nameCheckAbort = new AbortController();
            fetch(`${form.getAttribute('action').split('?')[0]}?checkName=${encodeURIComponent(name)}`, {
                headers: { Accept: 'application/json' },
                signal: nameCheckAbort.signal,
            })
                .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
                .then((data) => {
                    if (nameInput.value.trim().toLowerCase() !== name.toLowerCase()) return; // changed since
                    nameTaken = data.taken === true;
                    checkName();
                })
                .catch(() => {}); // aborted or offline - the server still catches it on submit
        }, 500);
    }
    nameInput.addEventListener('input', scheduleNameCheck);

    // Live character counters
    for (const field of form.querySelectorAll('[data-counter]')) {
        const output = document.getElementById(field.dataset.counter);
        field.addEventListener('input', () => { output.textContent = field.value.length; });
    }

    // Common passwords list - only downloaded once the password step is reached (the server checks it too)
    let commonPasswords = null;
    let commonPasswordsRequested = false;
    function loadCommonPasswords() {
        if (commonPasswordsRequested) return;
        commonPasswordsRequested = true;
        fetch(form.dataset.commonPasswords)
            .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
            .then((text) => {
                commonPasswords = new Set(text.split(/\r?\n/).map((line) => line.toLowerCase()));
                updatePassword();
            })
            .catch(() => { commonPasswordsRequested = false; });
    }

    // Password rules: a minimum length, a number of the 4 character types and not a common password
    const passwordMinLength = Number(password.dataset.minLength) || 1;
    const passwordCharTypes = Number(password.dataset.charTypes) || 0;
    const strength = form.querySelector('.onboarding-strength');
    const strengthLabel = form.querySelector('.onboarding-strength-label');
    const strengthBar = form.querySelector('.onboarding-strength-bar');
    const confirmField = form.querySelector('[data-password-confirm-field]');
    const passwordChecks = {
        length: (value) => value.length >= passwordMinLength,
        lower: (value) => /\p{Ll}/u.test(value),
        upper: (value) => /\p{Lu}/u.test(value),
        number: (value) => /\p{N}/u.test(value),
        special: (value) => /[^\p{Ll}\p{Lu}\p{N}]/u.test(value),
    };

    function updatePassword() {
        const value = password.value;
        const met = {};
        for (const [name, check] of Object.entries(passwordChecks)) {
            met[name] = check(value);
            form.querySelector(`[data-check="${name}"]`)?.classList.toggle('is-met', met[name]);
        }
        const charTypes = met.lower + met.upper + met.number + met.special;
        const isCommon = commonPasswords !== null && commonPasswords.has(value.toLowerCase());

        let message = '';
        if (value === '') message = 'Vælg en adgangskode.';
        else if (!met.length) message = `Din adgangskode skal være på mindst ${passwordMinLength} tegn.`;
        else if (charTypes < passwordCharTypes) {
            message = passwordCharTypes === 4
                ? 'Din adgangskode skal have små bogstaver, store bogstaver, tal og specialtegn.'
                : `Din adgangskode skal have mindst ${passwordCharTypes} af: små bogstaver, store bogstaver, tal og specialtegn.`;
        } else if (isCommon) message = 'Den adgangskode er for almindelig. Vælg en anden.';
        password.setCustomValidity(message);

        // Meter is the same whatever the rules are: one point per character type, plus one each for 8+ and 12+ characters
        const points = charTypes + (value.length >= 8) + (value.length >= 12);
        let level = 'strong';
        if (value === '') level = 'none';
        else if (isCommon) level = 'common';
        else if (message) level = 'weak';
        else if (points < 4) level = 'fair';
        else if (points < 6) level = 'good';

        strength.dataset.level = level;
        strengthBar.style.width = level === 'none' ? '0%' : `${((isCommon ? 1 : Math.max(points, 1)) / 6) * 100}%`;
        strengthLabel.textContent = {
            none: '',
            common: 'For almindelig - denne adgangskode er på en liste over lækkede adgangskoder',
            weak: 'For svag',
            fair: 'Svag',
            good: 'God',
            strong: 'Stærk',
        }[level];

        // Only ask for the password again once the first one is good enough
        confirmField.hidden = message !== '';
        checkPasswordsMatch();
    }

    function checkPasswordsMatch() {
        passwordConfirm.setCustomValidity(passwordConfirm.value === password.value ? '' : 'Adgangskoderne er ikke ens.');
    }
    password.addEventListener('input', updatePassword);
    passwordConfirm.addEventListener('input', checkPasswordsMatch);

    // Clear a server-side error once that answer is edited
    form.addEventListener('input', (event) => {
        if (event.target === avatarInput) return;
        event.target.closest('.onboarding-step')?.querySelector('.onboarding-error:not([data-name-taken-error])')?.remove();
    });

    form.noValidate = true; // validation is done per step above
    progress.hidden = false;
    updateClassField();
    // A name sent back after a failed sign-up is checked too, unless the server already said what's wrong with it
    if (nameInput.closest('.onboarding-step').querySelector('.onboarding-error:not([data-name-taken-error])')) checkName();
    else scheduleNameCheck();
    if (description) checkDescription();
    updatePassword();
    // Leave the first Tab for the skip link. Only move focus when changing steps.
    showStep(Math.min(Math.max(Number(form.dataset.startStep) || 1, 1), steps.length) - 1, false);
})();
