// node tools/solve.mjs [levels...]  plays the orders of moves with the real physics: all of them in small tombs. In large ones
// it does not play on from a position that tools/quick.mjs, which counts marks instead of grains, knows to be lost.
// Reports how many positions a tomb has, how many can still be won, and the shortest answer.
// Work is shared over all cores; levels that did not change come from tools/.cache.json.
import { Sim } from '../src/sim.js'; import { quick } from './quick.mjs'; import { settle, act } from './settle.mjs';
import { Worker, isMainThread, parentPort } from 'worker_threads'; import { cpus } from 'os';
import { readFileSync, writeFileSync } from 'fs'; import { createHash } from 'crypto'; import { fileURLToPath } from 'url';

const { LEVELS } = await import(process.env.LEVELS || '../src/levels.js');
if (!isMainThread) {
  const sims = new Map();
  parentPort?.on('message', ({ id, n, snap, a }) => {
    if (!sims.has(n)) sims.set(n, new Sim(LEVELS[n]()));
    const s = sims.get(n);
    if (snap) s.load(snap);
    s.events = [];
    if (a) act(s, a);
    const slow = settle(s);
    parentPort.postMessage({ id, won: s.won, slow, grains: s.n, tops: s.bodies.map(b => ((b.y - b.y0) / 5).toFixed(1)).join('/'), snap: s.save(), st: [s.seals.map(q => +q.on).join('') + s.ropes.filter(q => q.dry).map(q => +q.on).join(''), s.mirrors.map(m => m.dir > 0 ? 'a' : 'b').join(''), s.bodies.map(b => +((b.y - b.y0) / 5).toFixed(1))] });
  });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL('.cache.json', import.meta.url), hash = n => createHash('md5').update(readFileSync(new URL('../src/sim.js', import.meta.url)) + JSON.stringify(LEVELS[n]())).digest('hex');
  let cache = {}; try { cache = JSON.parse(readFileSync(file)); } catch {}
  const wait = new Map(), queue = [], pool = cpus().map(() => { const w = new Worker(new URL(import.meta.url)); w.free = true; return w; });
  let ids = 0;
  const LEVELSIZE = LEVELS.map(f => f().seals.length);
  const pump = () => { for (const w of pool) if (w.free && queue.length) { w.free = false; w.postMessage(queue.shift()); } };
  for (const w of pool) { w.on('message', m => { w.free = true; wait.get(m.id)(m); wait.delete(m.id); pump(); }); w.on('error', e => { console.error(String(e.stack).split('\n').slice(0, 6).join('\n')); process.exit(1); }); }
  const ask = (n, snap, a) => new Promise(r => { wait.set(++ids, r); queue.push({ id: ids, n, snap, a }); queue.sort((p, q) => LEVELSIZE[p.n] - LEVELSIZE[q.n]); pump(); });

  const solve = async n => {
    const lv = LEVELS[n](), h = hash(n);
    if (cache[h]) return cache[h];
    const q = quick(lv, { limit: 3000 }), big = q.states > 70; let strange = 0;
    const first = await ask(n), root = { path: '', next: [], st: first.st, q: q.root }, list = [root], wins = [];
    // the same seals, the same mirrors and pillars within a hand's breadth: the same position
    const same = st => list.find(c => c.st[0] === st[0] && c.st[1] === st[1] && c.st[2].every((y, i) => Math.abs(y - st[2][i]) < .35));
    let slow = 0, edge = [[root, first.snap]];
    if (first.won) return { bad: 'won at start' };
    while (edge.length) {
      const more = [];
      await Promise.all(edge.flatMap(([node, snap]) => {
        const acts = []; if (big && node.q && q.lost(node.q)) return [];
        lv.seals.forEach((e, i) => { if (snap.s[i][0] && !e.wax) acts.push(String(i)); });
        lv.mirrors.forEach((m, i) => { if (m.turn) acts.push('m' + i); });
        return acts.map(async a => {
          const m = await ask(n, snap, a), step = node.q?.next.find(([b]) => String(b) === a), qto = step?.[1], path = node.path + (node.path && ',') + a;
          slow = Math.max(slow, m.slow);
          if (m.won !== (qto === null)) strange++;
          if (m.won) { wins.push(path); node.next.push(null); (node.go ||= []).push([a, null]); return; }
          let to = same(m.st);
          if (!to) { const c = { path, next: [], tops: m.tops, st: m.st, q: qto }; to = c; list.push(c); more.push([c, m.snap]); }
          node.next.push(to); (node.go ||= []).push([a, to]);
        });
      }));
      edge = more;
    }
    const ok = new Set([null]);
    for (let ch = true; ch;) { ch = false; for (const c of list) if (!ok.has(c) && c.next.some(x => ok.has(x))) { ok.add(c); ch = true; } }
    // shortest way home from every position that still has one, for the hints
    const far = new Map([[null, 0]]);
    for (let ch = true; ch;) { ch = false; for (const c of list) for (const [a, to] of c.go || []) if (far.has(to) && far.get(to) + 1 < (far.get(c) ?? 1e9)) { far.set(c, far.get(to) + 1); c.move = a; ch = true; } }
    const live = new Set(list.filter(c => c.move).map(c => c.st[0] + c.st[1])), table = list.filter(c => live.has(c.st[0] + c.st[1])).map(c => [...c.st, c.move || 0]);   // the rest is lost
    let v = new Map(list.map(c => [c, 0]));   // chance that tapping at random gets there
    for (let i = 0; i < 300; i++) v = new Map(list.map(c => [c, c.next.length ? c.next.reduce((t, x) => t + (x ? v.get(x) : 1), 0) / c.next.length : 0]));
    wins.sort((a, b) => a.length - b.length);
    const seals = [...new Set(wins.map(w => w.split(',').filter(x => x[0] !== 'm').join()))];
    return cache[h] = { name: lv.name, states: q.states || list.length, alive: ok.size - 1, thought: q.luck, strange, luck: +(v.get(root) * 100).toFixed(1), best: wins[0], answers: seals.slice(0, 8), more: seals.length, slow, grains: first.grains, table };
  };
  const todo = process.argv.length > 2 ? process.argv.slice(2).map(x => x - 1) : LEVELS.map((_, i) => i), t0 = Date.now();
  await Promise.all(todo.map(async n => { const o = await solve(n); writeFileSync(file, JSON.stringify(cache)); console.log(n + 1, JSON.stringify({ ...o, table: undefined })); if (!o.best) process.exitCode = 1; }));
  writeFileSync(file, JSON.stringify(cache));
  if (todo.length === LEVELS.length) writeFileSync(new URL('../src/answers.js', import.meta.url), '// Written by tools/solve.mjs: every position of every tomb, [seals and dry ropes, mirrors, marks sunk, next move or 0 when lost]. What is not here is lost.\nexport const ANSWERS = [\n' + LEVELS.map((_, n) => JSON.stringify(cache[hash(n)].table)).join(',\n') + '\n];\n');
  console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s');
  pool.forEach(w => w.terminate());
}
