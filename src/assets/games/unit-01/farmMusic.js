// Growth out of hand's music: plays one song at a time that fits what's going on in the game, with a while of quiet after each.
//
// farm.js makes it with hbHubFarmMusic(files) and tells it with update() what the mood is, several times a second and when a setting changes.
// files is {mood: [url, ...]} from the page's data-music (hbHubFarmMusicFiles() in assets/php/games/farm/music.php, which also says what the moods are).
//
// A song always gets to end when it only turns from day to night or back. The vines, their heart and the ending don't wait: the
// song that's playing fades out and theirs comes on. The ending's own song isn't stopped by anything but the setting.
//
// Browsers only let a page play something once it has been clicked or a key was pressed, so nothing is heard before that. While the page
// is in the background it's paused. The sound goes through Web Audio, as an iPad doesn't let a page change the volume of an <audio> by itself.

(() => {
    const QUIET_MS = [45000, 90000]; // the least and the most time without music after a song
    const IN_S = 3; // how long a song takes to get up to its volume
    const OUT_S = 3; // and to fade out when something else is to be heard
    const OFF_S = 0.3; // the same when it's turned off
    const RETRY_MS = 30000; // when a song couldn't be loaded
    const CALM = ['day', 'night']; // the moods that wait for each other's songs to end

    window.hbHubFarmMusic = (files) => {
        const audio = new Audio();
        audio.preload = 'none'; // a song is only loaded when it's time for it
        let context = null; // made at the first click or key
        let loudness = null; // the gain that's the player's volume
        let fader = null; // and the one that fades the songs in and out

        let mood = null;
        let isOn = false;
        let volume = 0; // 0 to 1
        let playing = null; // the mood of the song that's on, also while it's paused in the background
        let isFading = false; // it's on its way out
        let isBlocked = false; // the browser wouldn't play it, so it waits for the next click
        let quietUntil = 0; // performance.now() when the next one may start
        const queues = {}; // what's left of each mood's songs before they start over, in a random order
        let latest = null; // the last song that played

        const isWaiting = (one, other) => CALM.includes(one) && CALM.includes(other);

        /** The next song for the mood: all of them once before any of them comes again, and never the same one twice in a row when there are more. */
        function pick() {
            if (!queues[mood]?.length) {
                const all = [...files[mood] ?? []];
                for (let n = all.length - 1; n > 0; n--) {
                    const other = Math.floor(Math.random() * (n + 1));
                    [all[n], all[other]] = [all[other], all[n]];
                }
                if (all.length > 1 && all[0] === latest) all.push(all.shift());
                queues[mood] = all;
            }
            return queues[mood].shift();
        }

        /** Turns the fader to that over so many seconds, from where it is. */
        function fade(to, seconds) {
            const at = context.currentTime;
            const from = fader.gain.value;
            fader.gain.cancelScheduledValues(at);
            fader.gain.setValueAtTime(from, at);
            fader.gain.linearRampToValueAtTime(to, at + seconds);
        }

        function play() {
            const song = latest;
            audio.play().catch((error) => {
                if (song !== latest || !playing || error.name === 'AbortError') return; // paused before it had begun: it goes on when the page is seen again
                if (error.name !== 'NotAllowedError') {
                    failed();
                    return;
                }
                isBlocked = true;
                queues[playing].unshift(song); // it's still its turn
                playing = null;
            });
        }

        /** The song couldn't be loaded, or not all of it. The next one may be fine. */
        function failed() {
            playing = null;
            quietUntil = performance.now() + RETRY_MS;
        }
        audio.addEventListener('error', failed);

        function start() {
            const song = pick();
            if (!song) return;
            latest = song;
            playing = mood;
            fader.gain.cancelScheduledValues(0);
            fader.gain.value = 0;
            audio.src = song;
            fade(1, IN_S);
            play();
        }

        function end(seconds) {
            if (isFading) return;
            isFading = true;
            fade(0, seconds);
            setTimeout(() => {
                isFading = false;
                playing = null;
                audio.pause();
                quietUntil = 0;
                step(); // what it made room for
            }, seconds * 1000);
        }

        /** Whatever there is to do now: end the song, start one, or nothing. */
        function step() {
            if (!context || isFading) return;
            if (playing) {
                if (!isOn) end(OFF_S);
                else if (playing !== mood && playing !== 'ending' && !isWaiting(playing, mood)) end(OUT_S);
                return;
            }
            if (isOn && mood && !isBlocked && !document.hidden && context.state === 'running' && performance.now() >= quietUntil) start();
        }

        audio.addEventListener('ended', () => {
            playing = null;
            const [least, most] = QUIET_MS;
            quietUntil = performance.now() + least + Math.random() * (most - least);
        });

        /** A click or a key: from now on the page may play something. */
        function wake() {
            if (!isOn) return;
            isBlocked = false;
            if (!context) {
                context = new AudioContext();
                loudness = context.createGain();
                fader = context.createGain();
                loudness.gain.value = volume;
                context.createMediaElementSource(audio).connect(fader).connect(loudness).connect(context.destination);
            }
            if (context.state !== 'running') context.resume().then(step, () => {});
            else step();
        }
        for (const what of ['pointerup', 'click', 'keydown']) document.addEventListener(what, wake, true);

        let goesOn = false; // it was playing when the page went to the background: a song paused with a media key stays paused
        document.addEventListener('visibilitychange', () => {
            if (!context) return;
            if (document.hidden) {
                goesOn = !audio.paused;
                audio.pause();
                context.suspend();
            } else if (isOn) {
                context.resume().then(step, () => {});
                if (playing && !isFading && goesOn) play();
            }
        });

        return {
            /** newMood: a key of files. isWanted: the player has the music on. percent: how loud, 0 to 100. */
            update(newMood, isWanted, percent) {
                if (newMood !== mood && !isWaiting(newMood, mood)) quietUntil = 0; // no more waiting: this is something new
                mood = newMood;
                isOn = isWanted && percent > 0;
                volume = (percent / 100) ** 2; // half way sounds half as loud to an ear
                if (loudness && loudness.gain.value !== volume && isOn) loudness.gain.setTargetAtTime(volume, context.currentTime, 0.03);
                step();
            },
        };
    };
})();
