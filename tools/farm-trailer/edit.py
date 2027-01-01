"""Puts the videos of the trailer for Growth out of hand together: the shots, the captions, the music and the game's own sounds.

    python edit.py CUT [CUT ...]         records what it needs, and makes them. The cuts are in CUTS
      --size 960x540    how big (each cut has its own size without it). A smaller one is for a quick look
      --no-text         without the captions and the logo, for putting them on in another program
      --av1             AV1 in .mkv with the sound uncompressed, for editing on, instead of H.264 in .mp4. Needs an NVIDIA card that can make it
      --again           records the shots again, also when they're there already. Needed when shots.js or the game has changed

The videos end up in Videos/growth-out-of-hand-trailer, with the shots in work/ beside them. What it does is written line by line to edit.log there.

How a cut is made: each of its shots has the place in the shot it starts at and how long it is, so what happens in it can land on the beat ("Balance" has
one each half second after its hit). The sounds are what the game asked for while the shot was recorded, played again by its own player (sounds.js).
"""
import argparse, base64, functools, json, re, subprocess, sys, threading, time
from pathlib import Path

from record import FPS, HERE, SRC, Brave, Listener, Server # it also finds the packages in %LOCALAPPDATA%/farm-trailer/py
import imageio_ffmpeg
import numpy as np

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
HOME = Path.home() / 'Videos/growth-out-of-hand-trailer'
MUSIC = SRC / 'assets/games/unit-01/music'
RATE = 48000
LOUDNESS = -14 # LUFS, what YouTube turns everything down to
PEAK = -2.5 # dB. AAC goes a bit over it

# shots:    (shot, where in it to start, how long), in seconds, one after the other
# captions: (which picture from titles.py, from, to)
# silence:  where every sound effect stops dead
# sounds:   more of the game's own sounds than the shots have: (at, which, how loud)
# music:    (song, where in it to start, from, to, how long it fades in, how long it fades out, how much louder in dB)
# louder:   how much louder the sound effects are than in the game from one time to another, in dB: they're up against the music, and the opening has only them
# ring:     the music's last note is the one that sounds here. It rings out until the end
# wind:     from, to
CUTS = {
    'trailer-60': {
        'size': (1920, 1080),
        'shots': [
            ('big', 0.5, 3), ('nine', 0, 3), ('niels', 0, 3),
            ('till', 0.1, 1.2), ('plant', 0.1, 1.2), ('water', 0.1, 1.2), ('harvest', 0, 1.4),
            ('grow4', 0, 1.5), ('grow6', 0, 1.5), ('grow9', 0, 1.5), ('grow12', 0, 1.5),
            ('drone1', 0, 3), ('drone3', 0.3, 2), ('drone10', 0.3, 3),
            ('giant', 0.55, 2.5), ('golden', 0.15, 1), ('mole', 0.25, 1), ('truck', 1, 1), ('pie', 0.9, 1.5),
            ('lab', 0, 4), ('strain', 0, 2),
            ('sprout', 0.4, 3.5), ('vines', 0, 3.5),
            ('cut', 0, 4), ('out', 0, 8),
        ],
        'captions': [
            ('caption-big', 0.3, 3), ('caption-nine', 3.3, 6), ('caption-grow', 14, 20), ('caption-drones', 20.3, 28), ('caption-sell', 28.2, 35),
            ('caption-lab', 35.2, 41), ('caption-got-out', 42.2, 48), ('caption-how-big', 52.4, 56.8), ('logo', 57, 60),
        ],
        'silence': [3, 41, 48],
        'sounds': [
            (3.6, 'crow', 0.55), (14, 'build', 0.5), (15.5, 'build', 0.6), (17, 'build', 0.7), (18.5, 'build', 0.8), (20, 'drone', 1),
            (34, 'cook', 1),
        ],
        'music': [('balance', 51.95, 3, 41, 1.5, 0.02, 0), ('biolumina', 10, 41, 47.9, 0.5, 0.25, 1), ('balance', 68.93, 47.98, 60, 0.005, 0.1, 0)],
        'louder': [(0, 3, 13), (9, 14, 4), (20, 28, 9), (28, 41, 3), (41, 48, 3), (48, 52, 3), (52, 60, 6)],
        'ring': 57,
        'wind': (3, 9),
    },
}


def run(command, **how):
    went = subprocess.run([str(part) for part in command], capture_output=True, **how)
    if went.returncode:
        raise RuntimeError(f'{Path(str(command[0])).name} failed: {went.stderr.decode(errors="replace")[-1500:]}')
    return went


def ramp(count):
    return np.linspace(0, 1, max(1, count), dtype=np.float32)[:, None]


# ----- The sound

def events_of(cut, work, name_of):
    """The sounds of the shots at the times they have in the cut: [[at, what, ...how], ...]"""
    events = [[0, 'loop', name, {'near': 0, 'aside': 0}] for name in ('drones', 'truck', 'rain')]
    at = 0
    for shot, start, long in cut['shots']:
        noted = json.loads((work / f'{name_of(shot)}.json').read_text('utf-8'))
        loops = {name: {'near': 0, 'aside': 0} for name in ('drones', 'truck', 'rain')}
        inside = []
        for when, what, *how in noted['sounds']:
            when = (when - noted['from']) / 1000 - start
            if what == 'loop' and when <= 0:
                loops[how[0]] = how[1]
            elif 0 <= when < long and what in ('play', 'loop', 'speak') and how[0] != 'toast': # the messages aren't in the picture
                inside.append([at + when, what, *how])
        events += [[at, 'stopSpeaking'], *([at, 'loop', name, place] for name, place in loops.items()), *inside]
        at += long
    events += [[when, 'play', name, {'near': near, 'aside': 0}] for when, name, near in cut['sounds']]
    return sorted(events, key=lambda event: event[0]), at


def play_sounds(cut, events, seconds):
    """The sound effects as samples. Each part between two silences is played on its own, so nothing is heard after it."""
    Server.page = b'<!DOCTYPE html><meta charset="utf-8"><script src="/assets/games/unit-01/farmSounds.js"></script>'
    server = Listener(('127.0.0.1', 0), functools.partial(Server, directory=str(SRC)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    out = np.zeros((round(seconds * RATE), 2), np.float32)
    edges = [0, *cut['silence'], seconds]
    brave = Brave('1', (400, 300))
    try:
        brave.send('Page.enable')
        for start, end in zip(edges, edges[1:]):
            brave.send('Page.navigate', url=f'http://127.0.0.1:{server.server_port}/games/growth-out-of-hand/?{start}')
            until = time.time() + 20
            while not brave.run(f"location.search === '?{start}' && document.readyState === 'complete' && Boolean(window.hbHubFarmSounds)"):
                if time.time() > until:
                    raise RuntimeError('the page for the sounds did not load')
                time.sleep(0.05)
            brave.run((HERE / 'sounds.js').read_text('utf-8') + '\n0')
            part = [[event[0] - start, *event[1:]] for event in events if start <= event[0] < end]
            made = brave.run(f'renderSounds({json.dumps(part)}, {end - start})')
            samples = np.frombuffer(base64.b64decode(made.split(',', 1)[1]), np.float32).reshape(-1, 2).copy()
            quiet = round(0.03 * RATE)
            samples[-quiet:] *= ramp(quiet)[::-1]
            first = round(start * RATE)
            samples = samples[:len(out) - first]
            out[first:first + len(samples)] += samples
    finally:
        brave.close()
        server.shutdown()
    return out


def lift(cut, samples):
    """The effects louder in the parts that say so, with a short slope between them."""
    gain = np.zeros(len(samples), np.float32)
    for start, end, louder in cut.get('louder', []):
        gain[round(start * RATE):round(end * RATE)] = louder
    soft = round(0.02 * RATE)
    gain = np.convolve(gain, np.ones(soft) / soft, 'same')
    return samples * (10 ** (gain / 20))[:, None].astype(np.float32)


def song(name, start, long):
    raw = run([FFMPEG, '-v', 'error', '-i', MUSIC / f'{name}.mp3', '-af', f'atrim={start}:{start + long},asetpts=PTS-STARTPTS', '-ac', 2, '-ar', RATE, '-f', 'f32le', '-']).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def play_music(cut, seconds):
    out = np.zeros((round(seconds * RATE), 2), np.float32)
    for name, start, begin, end, fade_in, fade_out, louder in cut['music']:
        samples = song(name, start, end - begin) * 10 ** (louder / 20)
        rise, fall = round(fade_in * RATE), round(fade_out * RATE)
        samples[:rise] *= ramp(rise) ** 2
        samples[-fall:] *= ramp(fall)[::-1]
        first = round(begin * RATE)
        out[first:first + len(samples)] += samples[:len(out) - first]
    if cut.get('ring') is not None: # what sounds in the half second from there goes on by itself in a big room, and the song stops
        first, stop = round(cut['ring'] * RATE), round((cut['ring'] + 0.9) * RATE)
        soft = round(0.35 * RATE)
        note = out[first:stop].copy()
        note[-soft:] *= ramp(soft)[::-1]
        long = len(out) - first
        when = np.arange(long)[:, None] / RATE
        room = np.random.default_rng(7).normal(size=(long, 2)).astype(np.float32) * np.exp(-when * 1.9) * np.minimum(1, when / 0.02)
        room = np.stack([np.convolve(room[:, side], np.ones(6) / 6, 'same') for side in (0, 1)], 1) # the high notes die first in a room
        size = 2 ** int(np.ceil(np.log2(len(note) + long)))
        wet = np.fft.irfft(np.fft.rfft(note, size, axis=0) * np.fft.rfft(room, size, axis=0), size, axis=0)[:long].astype(np.float32)
        wet *= 0.75 * np.sqrt((note ** 2).mean()) / np.sqrt((wet[:RATE] ** 2).mean())
        fall = round(0.8 * RATE)
        wet[-fall:] *= ramp(fall)[::-1]
        out[first:] = wet
        out[first:stop] += note
    return out


def blow(cut, seconds):
    """A soft wind, the only sound that isn't the game's: noise that comes and goes."""
    out = np.zeros((round(seconds * RATE), 2), np.float32)
    if not cut.get('wind'):
        return out
    start, end = cut['wind']
    count = round((end - start) * RATE)
    hz = np.fft.rfftfreq(count, 1 / RATE)
    shape = np.exp(-((np.log2(np.maximum(hz, 1)) - np.log2(420)) / 0.9) ** 2)
    noise = np.random.default_rng(3).normal(size=(count, 2))
    made = np.fft.irfft(np.fft.rfft(noise, axis=0) * shape[:, None], count, axis=0)
    when = np.arange(count) / RATE
    made *= (0.65 + 0.35 * np.sin(when * 1.7 + 1) * np.sin(when * 0.63))[:, None] / np.sqrt((made ** 2).mean()) * 0.016
    rise, fall = round(0.4 * RATE), round(2 * RATE)
    made[:rise] *= ramp(rise)
    made[-fall:] *= ramp(fall)[::-1]
    first = round(start * RATE)
    out[first:first + count] = made[:len(out) - first]
    return out


def loudness(path):
    """How loud a file is, all in all (LUFS), and its highest peak (dBTP)."""
    said = run([FFMPEG, '-hide_banner', '-nostats', '-i', path, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.decode(errors='replace')
    said = said[said.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', said)[1]), float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', said)[1])


def save_sound(samples, path):
    run([FFMPEG, '-y', '-v', 'error', '-f', 'f32le', '-ar', RATE, '-ac', 2, '-i', '-', '-c:a', 'pcm_f32le', path], input=samples.astype(np.float32).tobytes())


# ----- The picture

def join(cut, size, work, name_of, sound, path, is_av1):
    """All of it in one go: the shots after each other, the captions over them, and the sound."""
    inputs, graph, joined = [], [], ''
    for n, (shot, start, long) in enumerate(cut['shots']):
        inputs += ['-i', work / f'{name_of(shot)}.mp4']
        first = round(start * FPS)
        graph.append(f'[{n}:v]trim=start_frame={first}:end_frame={first + round(long * FPS)},setpts=PTS-STARTPTS[s{n}]')
        joined += f'[s{n}]'
    count = len(cut['shots'])
    graph.append(f'{joined}concat=n={count}:v=1:a=0[p0]')
    for n, (name, begin, end) in enumerate(cut['captions']):
        inputs += ['-loop', 1, '-framerate', FPS, '-t', end - begin, '-i', work / f'{name}-{size[0]}x{size[1]}.png']
        fade = 0.3 if name in ('logo', 'wishlist') else 0.12
        graph.append(f'[{count + n}:v]format=rgba,fade=t=in:d={fade}:alpha=1,setpts=PTS-STARTPTS+{begin}/TB[c{n}]')
        graph.append(f"[p{n}][c{n}]overlay=eof_action=pass:enable='between(t,{begin},{end - 0.5 / FPS})'[p{n + 1}]")
    total = count + len(cut['captions'])
    graph.append(f'[p{total - count}]format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709[v]')
    seconds = sum(long for *_, long in cut['shots'])
    rate = 20 * size[0] * size[1] / (1920 * 1080) # Mbps
    if is_av1: # as good as it gets, as it's made into another video afterwards. A whole picture each half second makes it easy to move around in
        how = ['-c:v', 'av1_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', 18, '-b:v', 0, '-spatial-aq', 1, '-g', FPS // 2, '-c:a', 'pcm_s24le', '-ar', RATE]
    else:
        how = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-b:v', f'{rate}M', '-maxrate', f'{rate * 1.5}M', '-bufsize', f'{rate * 2}M', '-g', FPS,
               '-c:a', 'aac', '-b:a', '320k', '-ar', RATE, '-movflags', '+faststart']
    run([FFMPEG, '-y', '-v', 'error', *inputs, '-i', sound, '-filter_complex', ';'.join(graph), '-map', '[v]', '-map', f'{total}:a', '-r', FPS, '-t', seconds,
         *how, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', path])


def make(name, args, log):
    began = time.time()
    cut = CUTS[name]
    size = args.size or cut['size']
    wide = f'{size[0]}x{size[1]}'
    work = HOME / 'work' / wide
    work.mkdir(parents=True, exist_ok=True)
    name_of = lambda shot: f'{shot}-{wide}'
    if args.no_text:
        cut = {**cut, 'captions': []}
    until = {} # how much of each shot is used
    for shot, start, long in cut['shots']:
        until[shot] = max(until.get(shot, 0), start + long)
    needed = []
    for shot, seconds in until.items():
        noted = work / f'{name_of(shot)}.json' # it's written last, so when it's there the shot is whole
        if args.again or not noted.exists() or json.loads(noted.read_text('utf-8')).get('seconds', 0) < seconds - 0.001:
            needed.append(f'{shot}:{seconds + 0.05:.2f}')
    if needed:
        log(f'{name}: recording {len(needed)} shots, see {work / "record.log"}')
        run([sys.executable, HERE / 'record.py', 'clip', *needed, '--size', wide, '--jobs', args.jobs, '--out', work])
    if cut['captions']:
        run([sys.executable, HERE / 'titles.py', '--size', wide, '--out', work])
    log(f'{name}: the pictures are there after {time.time() - began:.0f} s')
    events, seconds = events_of(cut, work, name_of)
    parts = {'effects': lift(cut, play_sounds(cut, events, seconds)), 'music': play_music(cut, seconds), 'wind': blow(cut, seconds)}
    for part, samples in parts.items():
        save_sound(samples, work / f'{name}-{part}.wav')
        log(f'{name}: {part}, peak {20 * np.log10(np.abs(samples).max() + 1e-9):.1f} dB')
    sound = work / f'{name}-sound.wav'
    save_sound(parts['effects'] * 10 ** (args.effects / 20) + parts['music'] * 10 ** (args.music / 20) + parts['wind'], sound)
    ready = work / f'{name}-ready.wav'
    louder = LOUDNESS - loudness(sound)[0]
    for _ in range(5): # the limiter takes a little of it, so it's measured again after that
        limit = f'volume={louder}dB,alimiter=limit={10 ** (PEAK / 20):.4f}:attack=2:release=60:level=false:latency=true'
        run([FFMPEG, '-y', '-v', 'error', '-i', sound, '-af', limit, '-ar', RATE, '-c:a', 'pcm_f32le', ready])
        off = LOUDNESS - loudness(ready)[0]
        if abs(off) < 0.15:
            break
        louder += off
    path = HOME / f"{name}-{wide}{'-no-text' if args.no_text else ''}.{'mkv' if args.av1 else 'mp4'}"
    join(cut, size, work, name_of, ready, path, args.av1)
    loud, peak = loudness(path)
    log(f'{name}: {path}, {loud} LUFS, peak {peak} dB, {path.stat().st_size / 1e6:.0f} MB, {time.time() - began:.0f} s')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('cuts', nargs='+', choices=list(CUTS))
    parser.add_argument('--size', type=lambda text: tuple(map(int, text.split('x'))))
    parser.add_argument('--again', action='store_true')
    parser.add_argument('--no-text', action='store_true')
    parser.add_argument('--av1', action='store_true')
    parser.add_argument('--jobs', default=10, type=int)
    parser.add_argument('--effects', default=-3, type=float, help='how loud the sound effects are, in dB')
    parser.add_argument('--music', default=-3, type=float, help='how loud the music is, in dB')
    args = parser.parse_args()
    HOME.mkdir(parents=True, exist_ok=True)

    def log(text):
        line = f'{time.strftime("%H:%M:%S")} {text}'
        with open(HOME / 'edit.log', 'a', encoding='utf-8') as file:
            file.write(line + '\n')
        print(line, flush=True)

    for name in args.cuts:
        make(name, args, log)


if __name__ == '__main__':
    main()
