// Cookie notice (footer.php): the small box in the corner saying the site uses cookies and that using it means you
// agree to the terms and the privacy policy (both boxes are in Danish). footer.php renders it hidden on every page; this shows it until "Forstået" is
// clicked, and then remembers that in localStorage so it stays away.
//
// Clicking it away also remembers which versions of the Terms of Service and the Privacy Policy those were (the dates
// in the second box's data-terms-updated / data-privacy-updated, from assets/php/legalUpdated.php). When either later
// gets a new date, that second box - "the Terms of Service and/or the Privacy Policy have been updated" - shows
// instead, with only the part about the one(s) that changed, until its own "Got it" is clicked (which saves both dates)
// or it has been up for 2 minutes, whichever comes first: then it closes itself and counts as clicked. The 2 minutes run
// from when it was first shown, across pages (the time is kept in 'hbHubLegalNoticeShown' with the versions it was
// for, and removed again once they're saved), so clicking around the site doesn't start them over. The cookie notice
// itself never closes on its own: a new visitor has to click "Forstået".
// Someone with no version saved at all clicked the cookie notice away before versions were remembered, so agreed to
// some older version, and gets the box too. (The terms key used to be 'hbHubTermsSeen', which quietly saved the current
// date for those people instead; it was renamed so everyone who agreed before the 14 November 2026 terms gets told about
// them. The privacy key was added on 14 November 2026, so everyone who'd already clicked the cookie notice away then
// was told about that day's privacy policy.)
//
// This file used to be cookieNotice.js, but ad blockers' cookie-notice lists blocked it by that name (the Watchdog
// counted it failing to load on most pages), so keep "cookie", "notice", "consent" and the like out of its name.
(() => {
    const NOTICE_KEY = 'hbHubCookieNotice';
    const TERMS_KEY = 'hbHubTermsAgreed';
    const PRIVACY_KEY = 'hbHubPrivacyAgreed';
    const SHOWN_KEY = 'hbHubLegalNoticeShown'; // {"versions": "<terms>|<privacy>", "at": <ms>}
    const AUTO_CLOSE_MS = 120 * 1000; // how long the "has been updated" box stays up on its own
    const notice = document.querySelector('[data-cookie-notice]');
    const legalNotice = document.querySelector('[data-corner-terms]');
    if (!notice) return;
    const termsVersion = legalNotice?.dataset.termsUpdated ?? '';
    const privacyVersion = legalNotice?.dataset.privacyUpdated ?? '';

    /** localStorage that just gives up (null / nothing saved) when there's no storage, e.g. in a private window. */
    const read = (key) => {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    };
    const write = (key, value) => {
        try {
            localStorage.setItem(key, value);
        } catch {
            // nowhere to remember it, so it's only gone from this page
        }
    };

    const remove = (key) => {
        try {
            localStorage.removeItem(key);
        } catch {
            // nothing was saved then either
        }
    };

    /** Remembers the versions on this page as the ones agreed to (and forgets when the box about them was shown). */
    const saveVersions = () => {
        if (termsVersion) write(TERMS_KEY, termsVersion);
        if (privacyVersion) write(PRIVACY_KEY, privacyVersion);
        remove(SHOWN_KEY);
    };

    /**
     * Shows a box and hides it again (remembering why) when its "Got it" is clicked. Returns a function that does the
     * same as the click, for closing it some other way; it only counts once.
     */
    const showUntilClicked = (box, button, onClick) => {
        let closed = false;
        const close = () => {
            if (closed) return;
            closed = true;
            box.hidden = true;
            onClick();
        };
        box.hidden = false;
        box.querySelector(button).addEventListener('click', close);
        return close;
    };

    /**
     * When the "has been updated" box about these versions was first shown (ms), saving now as that time if it hasn't
     * been shown before. A time for other versions (the box was up for an older change that never got saved) or one in
     * the future (the clock was moved) starts over.
     */
    const firstShownAt = () => {
        const versions = `${termsVersion}|${privacyVersion}`;
        const now = Date.now();
        try {
            const saved = JSON.parse(read(SHOWN_KEY) ?? 'null');
            if (saved?.versions === versions && Number.isFinite(saved.at) && saved.at <= now) return saved.at;
        } catch {
            // not ours / broken: start over
        }
        write(SHOWN_KEY, JSON.stringify({ versions, at: now }));
        return now;
    };

    if (read(NOTICE_KEY) !== 'seen') {
        // Never clicked away (or no storage: then it comes back on the next page, and the second box never shows)
        showUntilClicked(notice, '[data-cookie-notice-ok]', () => {
            write(NOTICE_KEY, 'seen');
            saveVersions();
        });
        return;
    }

    if (!legalNotice) return;
    // null = agreed before versions were kept, so to an older version than this one
    const termsChanged = termsVersion !== '' && read(TERMS_KEY) !== termsVersion;
    const privacyChanged = privacyVersion !== '' && read(PRIVACY_KEY) !== privacyVersion;
    if (!termsChanged && !privacyChanged) return;

    // Already up for 2 minutes on earlier pages: count it as seen without showing it again
    const timeLeft = firstShownAt() + AUTO_CLOSE_MS - Date.now();
    if (timeLeft <= 0) {
        saveVersions();
        return;
    }

    // Only the part about what changed: "vilkårene (...)", "privatlivspolitikken (...)", or both (the box is in Danish)
    legalNotice.querySelector('[data-corner-legal="terms"]').hidden = !termsChanged;
    legalNotice.querySelector('[data-corner-legal="privacy"]').hidden = !privacyChanged;
    legalNotice.querySelector('[data-corner-legal-and]').hidden = !(termsChanged && privacyChanged);
    legalNotice.querySelector('[data-corner-legal-them]').textContent = termsChanged && privacyChanged
        ? 'de nye versioner'
        : termsChanged ? 'de nye vilkår' : 'den nye privatlivspolitik';
    legalNotice.setAttribute('aria-label', termsChanged && privacyChanged
        ? 'Vilkår og privatlivspolitik opdateret'
        : termsChanged ? 'Vilkår opdateret' : 'Privatlivspolitik opdateret');

    const close = showUntilClicked(legalNotice, '[data-corner-terms-ok]', saveVersions);
    setTimeout(close, timeLeft);
})();
