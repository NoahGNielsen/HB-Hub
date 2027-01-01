"""Records the shots of the trailer for Growth out of hand (docs/plans/growth-out-of-hand-trailer.md) from the real game, in headless Brave.

    python record.py still SHOT [SHOT ...] [--at SECONDS] [--size 1920x1080]    one picture of each, SECONDS into the shot (half way without it)
    python record.py clip SHOT [SHOT ...] [--size 1920x1080]                    the whole shot, 60 a second, and its sounds as SHOT.json. SHOT:3 is only its first 3 seconds
      --jobs N     that many at once (4)
      --out DIR    where they go (Videos/growth-out-of-hand-trailer/work)

The shots are in shots.js, and inject.js is what makes the game's clock stand still between the pictures. A small server on this PC gives Brave the game's
page (page.php) and files. Nothing else can be reached from it: no live site, no database, no save of a player.

Needs PHP and Brave, and Python's websockets, imageio-ffmpeg and pillow (titles.py) in %LOCALAPPDATA%/farm-trailer/py:
    pip install --target %LOCALAPPDATA%/farm-trailer/py imageio-ffmpeg websockets pillow

What it does is written line by line to record.log in the folder, so a long run can be followed. Only the Braves it started itself are closed.
"""
import argparse, base64, functools, json, math, os, queue, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

LOCAL = Path(os.environ['LOCALAPPDATA'])
sys.path.insert(0, str(LOCAL / 'farm-trailer' / 'py'))
import imageio_ffmpeg
from websockets.sync.client import connect

HERE = Path(__file__).resolve().parent
SRC = HERE.parent.parent / 'src'
BRAVE = Path(os.environ['PROGRAMFILES']) / 'BraveSoftware/Brave-Browser/Application/brave.exe'
FPS = 60
# Without this in a new profile, Brave tries the Windows password again and again and locks the account (see "Headless Brave on Windows" in CLAUDE.md)
LOCAL_STATE = '{"password_manager":{"os_password_blank":false,"os_password_last_changed":"9223372036854775807"}}'


class Listener(ThreadingHTTPServer):
    request_queue_size = 256 # the usual 5 turns some of them away when many Braves start at once


class Server(SimpleHTTPRequestHandler):
    page = b''

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/games/growth-out-of-hand/':
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(self.page)))
            self.end_headers()
            self.wfile.write(self.page)
        elif path.startswith('/assets/') and '/php/' not in path:
            super().do_GET()
        else:
            self.send_error(404)

    def log_message(self, *_):
        pass


class Brave:
    """One headless Brave with a profile folder of its own, and one page in it."""

    def __init__(self, name, size):
        self.profile = LOCAL / 'claude-brave' / f'farm-trailer-{name}'
        self.profile.mkdir(parents=True, exist_ok=True)
        state = self.profile / 'Local State'
        if not state.exists():
            state.write_bytes(LOCAL_STATE.encode('utf-8'))
        port = self.profile / 'DevToolsActivePort'
        port.unlink(missing_ok=True)
        self.process = subprocess.Popen([
            str(BRAVE), '--headless=new', f'--user-data-dir={self.profile}', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
            '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--mute-audio', '--hide-scrollbars',
            '--force-color-profile=srgb', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', f'--window-size={size[0]},{size[1]}', 'about:blank',
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.id = 0
        self.session = None
        try:
            self.open_page(port)
        except BaseException:
            self.close()
            raise

    def open_page(self, port):
        until = time.time() + 30
        while not (port.exists() and len(port.read_text().split()) == 2):
            if time.time() > until or self.process.poll() is not None:
                raise RuntimeError('Brave did not start')
            time.sleep(0.1)
        number, path = port.read_text().split()
        self.socket = connect(f'ws://127.0.0.1:{number}{path}', max_size=None, compression=None, legacy=True)
        target = self.send('Target.createTarget', url='about:blank')
        self.session = self.send('Target.attachToTarget', targetId=target['targetId'], flatten=True)['sessionId']

    def send(self, method, **params):
        self.id += 1
        message = {'id': self.id, 'method': method, 'params': params}
        if self.session:
            message['sessionId'] = self.session
        self.socket.send(json.dumps(message))
        while True:
            answer = json.loads(self.socket.recv(timeout=120))
            if answer.get('id') == self.id:
                if 'error' in answer:
                    raise RuntimeError(f"{method}: {answer['error']['message']}")
                return answer['result']

    def run(self, script):
        answer = self.send('Runtime.evaluate', expression=script, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in answer:
            raise RuntimeError(answer['exceptionDetails'].get('exception', {}).get('description', 'error in the page'))
        return answer['result'].get('value')

    def picture(self):
        return base64.b64decode(self.send('Page.captureScreenshot', format='png', optimizeForSpeed=True)['data'])

    def close(self):
        """Asks it to close, and stops this one process when it doesn't."""
        try:
            self.session = None
            self.send('Browser.close')
        except Exception:
            pass
        try:
            self.process.wait(5)
        except subprocess.TimeoutExpired:
            subprocess.run(['taskkill', '/PID', str(self.process.pid), '/T', '/F'], capture_output=True) # it and what it started, nobody else's


def sweep(count):
    """Stops what's left of the Braves this run started: only those with one of its own profile folders in their command line."""
    names = '|'.join(str(n + 1) for n in range(count))
    script = f"Get-CimInstance Win32_Process -Filter \"Name='brave.exe'\" | Where-Object {{ $_.CommandLine -match 'claude-brave.farm-trailer-({names})[ \\\"]' }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; 1 }}"
    left = subprocess.run(['powershell.exe', '-NoProfile', '-Command', script], capture_output=True, text=True, timeout=30).stdout.split()
    return len(left)


def set_size(brave, size, zoom):
    """
    zoom: how many pixels of a 1080p picture there are to a CSS pixel, so the farm and its popups can be bigger than the game's own limit and still be sharp.
    A smaller picture shows just the same, only smaller. The zoom is rounded to one that makes the picture exactly that size, and not a pixel more or less.
    """
    parts = math.gcd(*size)
    css = max(1, round(1080 * parts / min(size) / zoom)) # that many CSS pixels for each part
    brave.send('Emulation.setDeviceMetricsOverride', width=size[0] // parts * css, height=size[1] // parts * css, deviceScaleFactor=parts / css, mobile=False)


def open_shot(brave, address, shot, size):
    brave.send('Page.enable')
    set_size(brave, size, 1)
    brave.send('Emulation.setFocusEmulationEnabled', enabled=True)
    script = (HERE / 'inject.js').read_text('utf-8') + (HERE / 'shots.js').read_text('utf-8') + f'\ntrailer.start({json.dumps(shot)});'
    brave.send('Page.addScriptToEvaluateOnNewDocument', source=script)
    brave.send('Page.navigate', url=f'{address}/games/growth-out-of-hand/#play')
    until = time.time() + 30
    while not brave.run("document.readyState === 'complete' && Boolean(window.trailer?.shot)"):
        if time.time() > until:
            raise RuntimeError('the page did not load')
        time.sleep(0.1)
    set_size(brave, size, brave.run('trailer.shot.zoom ?? 1'))
    ready = brave.run('trailer.getReady()')
    if ready['errors'] or not ready['isPlaying']:
        raise RuntimeError(f'the farm did not open: {ready}')


def record(shot, args, address, log, profiles):
    began = time.time()
    shot, _, only = shot.partition(':')
    profile = profiles.get() # one for each that runs at once
    brave = None
    try:
        brave = Brave(profile, args.size)
        open_shot(brave, address, shot, args.size)
        seconds = brave.run('trailer.shot.seconds')
        if only:
            seconds = min(seconds, float(only))
        name = f'{shot}-{args.size[0]}x{args.size[1]}'
        log(f'{name}: open after {time.time() - began:.1f} s')
        step = f'trailer.next({1000 / FPS!r})'
        if args.what == 'still':
            for _ in range(round((brave.run('trailer.shot.still ?? trailer.shot.seconds / 2') if args.at is None else args.at) * FPS) + 1):
                brave.run(step)
            (args.out / f'{name}.png').write_bytes(brave.picture())
        else:
            count = round(seconds * FPS)
            coder = subprocess.Popen([
                imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', str(FPS), '-i', '-',
                '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'fast', '-crf', '8', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                str(args.out / f'{name}.mp4')], stdin=subprocess.PIPE)
            drawing = time.time()
            for n in range(count):
                brave.run(step)
                coder.stdin.write(brave.picture())
                if n % 60 == 59:
                    each = (time.time() - drawing) / (n + 1)
                    log(f'{name}: {n + 1}/{count}, {each * 1000:.0f} ms each, {each * (count - n - 1):.0f} s left')
            coder.stdin.close()
            if coder.wait():
                raise RuntimeError('ffmpeg failed')
            sounds = brave.run('({from: trailer.from, sounds: trailer.sounds})') | {'seconds': seconds}
            (args.out / f'{name}.json').write_text(json.dumps(sounds), 'utf-8')
        errors = brave.run('trailer.errors')
        log(f'{name}: done in {time.time() - began:.1f} s' + (f', with errors: {errors}' if errors else ''))
        return not errors
    except Exception as error:
        log(f'{shot}: FAILED: {error}')
        return False
    finally:
        if brave:
            brave.close()
        profiles.put(profile)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('what', choices=['still', 'clip'])
    parser.add_argument('shots', nargs='+')
    parser.add_argument('--at', type=float)
    parser.add_argument('--size', default='1920x1080', type=lambda text: tuple(map(int, text.split('x'))))
    parser.add_argument('--jobs', default=4, type=int)
    parser.add_argument('--out', default=Path.home() / 'Videos/growth-out-of-hand-trailer/work', type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    lock = threading.Lock()

    def log(text):
        line = f'{time.strftime("%H:%M:%S")} {text}'
        with lock, open(args.out / 'record.log', 'a', encoding='utf-8') as file:
            file.write(line + '\n')
            print(line, flush=True)

    Server.page = subprocess.run(['php', '-d', 'display_errors=stderr', str(HERE / 'page.php')], capture_output=True, check=True).stdout
    server = Listener(('127.0.0.1', 0), functools.partial(Server, directory=str(SRC)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f'http://127.0.0.1:{server.server_port}'
    profiles = queue.Queue()
    for n in range(args.jobs):
        profiles.put(str(n + 1))
    with ThreadPoolExecutor(args.jobs) as pool:
        went = list(pool.map(lambda shot: record(shot, args, address, log, profiles) or record(shot, args, address, log, profiles), args.shots)) # a Brave can get stuck on a busy PC, so each has a second try
    server.shutdown()
    left = sweep(args.jobs)
    log(f'{sum(went)} of {len(went)} went well' + (f', stopped {left} processes that were left' if left else ''))
    sys.stdout.flush()
    os._exit(0 if all(went) else 1) # not waiting for a connection to a Brave that's gone


if __name__ == '__main__':
    main()
