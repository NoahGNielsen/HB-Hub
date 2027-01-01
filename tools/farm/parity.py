"""Growth out of hand's parity test: the same games played by the page's rules (src/assets/games/unit-01/farmRules.js) and by the server's
(src/assets/php/games/farm/farm.php), which have to end exactly the same. If they don't, the game jumps when it's saved. Run it after every change to the rules:

    python tools/farm/parity.py                       a minute or so: a few games from each chapter and Free play
      --rounds N     that many games from each start (6)
      --seed N       other games than the usual ones (1)
      --moves N      moves in each game (600)
      --jobs N       that many at once (6)
      --start NAME   only from the starts with that in their name, like "chapter 9" or "rich"

play.js plays at random in headless Brave, with nights away and moves that aren't allowed in between, and parity.php plays what it sends again and
compares the whole game after every save. When one goes wrong it's played once more with a save after each move, to say which move it was. It also fails
when a move in farmRules.js never went well in any of the games: then play.js doesn't know it yet, or can't get that far.

Needs PHP, Brave and what tools/farm-trailer/record.py needs, whose Brave it uses (with a profile of its own in %LOCALAPPDATA%/claude-brave). Nothing is
sent anywhere, and no database or save of a player is used. It ends with 1 when something's wrong.
"""
import argparse, json, queue, re, subprocess, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'farm-trailer'))
sys.dont_write_bytecode = True
from record import SRC, Brave

RULES = SRC / 'assets' / 'games' / 'unit-01' / 'farmRules.js'
PHP = ['php', str(HERE / 'parity.php')]
lock = threading.Lock()


def say(*words):
    with lock:
        print(*words, flush=True)


class Player(threading.Thread):
    """One Brave and one PHP, which take games from the list until there are no more."""

    def __init__(self, number, jobs, setup, options):
        super().__init__(daemon=True)
        self.number, self.jobs, self.setup, self.options = number, jobs, setup, options
        self.did, self.counts, self.wrong, self.saves, self.slowest, self.error = {}, {}, 0, 0, (0, ''), None

    def run(self):
        brave = server = None
        try:
            brave = Brave(f'parity-{self.number}', (800, 600))
            server = subprocess.Popen(PHP, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding='utf-8')
            for script in (RULES, HERE / 'play.js'):
                brave.run(script.read_text('utf-8') + '\n;0')
            brave.run(f'self.SETUP = {json.dumps(self.setup)}; 0')
            self.brave, self.server = brave, server
            while True:
                try:
                    name, seed = self.jobs.get_nowait()
                except queue.Empty:
                    return
                self.game(name, seed)
        except Exception as error:
            self.error = error
            say(f'player {self.number} stopped: {error}')
        finally:
            if brave:
                brave.close()
            if server:
                server.stdin.close()
                server.wait(10)

    def play(self, name, seed, only=None):
        """That game by the page's rules, and what the server makes of it."""
        options = json.dumps({'moves': self.options.moves, 'only': only, 'quick': name.startswith('vines')})
        played = self.brave.run(f'JSON.stringify(farmPlay(SETUP.config, SETUP.starts[{json.dumps(name)}], {seed}, {options}))')
        played = json.loads(played)
        self.server.stdin.write(json.dumps({'start': self.setup['starts'][name], 'saves': played['saves']}) + '\n')
        self.server.stdin.flush()
        line = self.server.stdout.readline()
        if not line:
            raise RuntimeError(f'the server stopped in "{name}", seed {seed}')
        return played, json.loads(line)

    def game(self, name, seed):
        started = time.time()
        played, answer = self.play(name, seed)
        self.saves += len(played['saves'])
        self.slowest = max(self.slowest, (answer['ms'], name))
        for kind, (well, not_) in played['did'].items():
            one = self.did.setdefault(kind, [0, 0])
            one[0] += well
            one[1] += not_
        for what, count in played['counts'].items():
            self.counts[what] = self.counts.get(what, 0) + count
        if 'different' not in answer:
            say(f'same       {name}, seed {seed}: {len(played["saves"])} saves, {time.time() - started:.1f} s')
            return
        self.wrong += 1
        closer, exact = self.play(name, seed, answer['save'])
        if 'different' in exact:
            played, answer = closer, exact
        save = played['saves'][answer['save']]
        lines = [f'DIFFERENT  {name}, seed {seed}, after {json.dumps(save["moves"][-3:])} at {save["now"]} ({answer["count"]} places):']
        lines += [f'             {where}: the page has {json.dumps(page)[:150]}, the server {json.dumps(server)[:150]}' for where, page, server in answer['different']]
        say('\n'.join(lines))


def main():
    parser = argparse.ArgumentParser()
    for name, usual in (('rounds', 6), ('seed', 1), ('moves', 600), ('jobs', 6)):
        parser.add_argument(f'--{name}', type=int, default=usual)
    parser.add_argument('--start', default='')
    options = parser.parse_args()
    started = time.time()

    setup = json.loads(subprocess.run([*PHP, 'starts'], capture_output=True, check=True).stdout)
    names = [name for name in setup['starts'] if options.start in name]
    jobs = queue.Queue()
    for n in range(options.rounds):
        for name in names:
            jobs.put((name, (options.seed * 1000 + n) * 100 + list(setup['starts']).index(name)))
    say(f'{jobs.qsize()} games from {len(names)} starts')
    players = [Player(n + 1, jobs, setup, options) for n in range(options.jobs)]
    for player in players:
        player.start()
    for player in players:
        player.join()

    did, counts = {}, {}
    for player in players:
        for kind, (well, not_) in player.did.items():
            one = did.setdefault(kind, [0, 0])
            one[0] += well
            one[1] += not_
        for what, count in player.counts.items():
            counts[what] = counts.get(what, 0) + count
    moves = re.findall(r'^ {12}([a-zA-Z]+)\(s\b', RULES.read_text('utf-8').split('const MOVES = {')[1].split('\n        };')[0], re.M)
    never = [kind for kind in moves if did.get(kind, [0])[0] == 0]
    say('\nmoves that went well, and that were turned down: ' + ', '.join(f'{kind} {did.get(kind, [0, 0])[0]}/{did.get(kind, [0, 0])[1]}' for kind in moves))
    say('what happened: ' + ', '.join(f'{what} {count}' for what, count in counts.items()))
    ms, name = max(player.slowest for player in players)
    say(f'the slowest save took the server {ms} ms ({name})')
    wrong = sum(player.wrong for player in players)
    stopped = any(player.error for player in players)
    if never and not options.start:
        say('NEVER HAPPENED: ' + ', '.join(never))
    say(f'{wrong} games different, {sum(player.saves for player in players)} saves, {time.time() - started:.0f} s')
    sys.exit(1 if wrong or stopped or (never and not options.start) else 0)


if __name__ == '__main__':
    main()
