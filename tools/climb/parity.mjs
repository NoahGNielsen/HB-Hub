// Plays the games parity.php made with the browser's rules (src/assets/js/climbRules.js), and compares the whole state
// after every input. Run it with parity.sh.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.runInNewContext(readFileSync(new URL('../../src/assets/js/climbRules.js', import.meta.url), 'utf8'), { window });
const rules = window.hbHubClimbRules;
const games = JSON.parse(readFileSync(0, 'utf8'));
let ops = 0;
games.forEach((game, number) => {
  const g = rules.fresh((index) => game.pieces[index], game.limit);
  game.ops.forEach((op, at) => {
    if (op[0] === 'i') rules.input(g, op[1]);
    if (op[0] === 'g') rules.receive(g, op[1], op[2], op[3]);
    if (op[0] === 'b') Object.assign(g, { board: [...'.'.repeat(220 - op[1].length), ...op[1]], piece: op[2], rot: 0, x: 3, y: 2, lowest: 2 });
    if (op[0] === 't') for (let i = 0; i < op[1]; i++) rules.tick(g);
    const state = `${rules.check(g)}|${g.board.join('')}|${[g.piece, g.rot, g.x, g.y, g.hold, g.ticks, g.lock, g.resets, g.b2b,
      g.combo, g.sent, g.blocked, g.by, g.out.reduce((sum, rows) => sum + rows, 0)].join(',')}|${JSON.stringify(g.queue)}`;
    if (state !== game.checks[at]) {
      console.log(`Game ${number} differs after op ${at} (${op.join(' ')}):\n  PHP ${game.checks[at]}\n  JS  ${state}`);
      process.exit(1);
    }
    ops++;
  });
});
console.log(`The same in both: ${games.length} games, ${ops} steps.`);
