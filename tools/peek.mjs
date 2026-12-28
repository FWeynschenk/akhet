// node tools/peek.mjs <level> <moves like 0,2,m1> <out.png>  plays moves and draws a plain picture
import { Sim } from '../src/sim.js';
import { writeFileSync } from 'fs'; import { execFileSync } from 'child_process';
const { LEVELS } = await import(process.env.LEVELS || '../src/levels.js');   // another file with tombs to try
const [, , n, moves = '', out] = process.argv, lv = LEVELS[n - 1](), t0 = Date.now(), s = new Sim(lv);
console.log('load', Date.now() - t0, 'ms', s.n, 'grains', 'tops', s.bodies.map(b => b.y.toFixed(2)), 'want', lv.pillars.map(p => p.y), 'depth', lv.depth);
const settle = () => { const t = Date.now(); let k = 0, tr = []; do { s.step(); tr.push(s.bodies.map(b => b.y)); } while (++k < 3000 && !(s.still && k > 100) );
  const e = tr[tr.length - 1], q = tr.findIndex(r => r.every((y, i) => Math.abs(y - e[i]) < .5)); console.log(k, 'frames, there after', q, Date.now() - t, 'ms; sunk', s.bodies.map((b, i) => ((b.y - lv.pillars[i].y) / 5).toFixed(2)), 'lit', s.lits.map(v => v.toFixed(2)).join('/'), s.won ? 'WON' : '', s.events.splice(0).map(e => e.kind).join()); };
settle();
for (const m of moves.split(',').filter(Boolean)) { console.log('move', m); m[0] === 'm' ? s.turn(s.mirrors[+m.slice(1)]) : s.open(s.seals[+m]); settle(); }
if (out) {
  const ms = s.mirrors.map(m => { const [x, y] = s.mirrorAt(m), k = Math.SQRT1_2 * m.len; return [x - k * m.dir, y + k, x + k * m.dir, y - k]; });
  writeFileSync(out + '.json', JSON.stringify({ depth: lv.depth, open: lv.open, g: [...s.x.slice(0, s.n)].map((x, i) => [x, s.y[i]]), b: s.bodies, s: s.seals.map(({ b, ...q }) => q), p: s.paths, m: ms, goals: lv.goals, r: s.ropes.flatMap(q => q.on ? [q.a, q.b].flatMap(i => [-4.7, 4.7].map(e => [s.bodies[i].x + e, s.bodies[i].y, q.dry])) : []), t: lv.tallies }));
  execFileSync('python3', [new URL('shot2d.py', import.meta.url).pathname, out + '.json', out]);
}
