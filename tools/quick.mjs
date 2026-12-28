// Plays a tomb without grains: rooms hold marks, pillars sink by marks, and the light is the game's own.
// Good enough to search thousands of layouts in minutes. tools/solve.mjs has the last word.
import { Sim, field, MARK, W, H, TOP } from '../src/sim.js';

export function quick(lv, { limit = 1500, f } = {}) {
  const s = Object.create(Sim.prototype), F = f ? { f } : field(lv.open);
  Object.assign(s, {
    lv, F, f: F.f, n: 0, x: new Float64Array(400), y: new Float64Array(400), count: new Uint16Array((W + 1) * (H - TOP + 1)), events: [], hit: 0, still: true,
    seals: lv.seals.map((q, id) => ({ id, ...q, on: true, heat: 0 })), mirrors: lv.mirrors.map((m, id) => ({ id, len: 3.45, ...m, a: m.dir })),
    bodies: lv.pillars.map((p, id) => ({ id, ...p, y0: p.y })), ropes: lv.ropes.map(([a, b, dry], id) => ({ id, a, b, dry, on: true, heat: 0 })),
  });
  const max = lv.pillars.map(p => (p.max - p.y) / MARK);
  const init = { k: lv.pillars.map(() => 0), f: lv.rooms.map(() => 0), c: lv.rooms.map(r => r.ports.map(p => p.silo || 0)), on: lv.seals.map(() => 1), dir: lv.mirrors.map(m => m.dir), rope: lv.ropes.map(() => 1), log: [] };
  const copy = o => ({ k: [...o.k], f: [...o.f], c: o.c.map(a => [...a]), on: [...o.on], dir: [...o.dir], rope: [...o.rope], log: [...o.log] });
  const flow = o => {
    for (let ch = true; ch;) {
      ch = false;
      lv.rooms.forEach((r, i) => r.ports.forEach((p, j) => {
        if (!o.on[p.seal]) {
          const have = p.silo ? o.c[i][j] : Math.min(max[p.from], p.until ?? 99) - o.k[p.from], x = Math.min(r.cap - o.f[i], have);
          if (x > .01) { o.f[i] += x; ch = true; if (p.silo) { o.c[i][j] -= x; o.log.push('s' + i); } else { o.k[p.from] += x; o.log.push('r' + i + ':' + p.from); } }
        }
      }));
    }
    lv.ropes.forEach(([a, b], i) => { if (o.rope[i]) { const h = lv.pillars[a].hang ? a : b, g = h === a ? b : a; o.k[h] = -o.k[g]; } else for (const h of [a, b]) if (lv.pillars[h].hang) o.k[h] = max[h]; });
  };
  // everything that happens by itself
  const settle = o => {
    for (let g = 0; g < 20; g++) {
      flow(o);
      s.bodies.forEach((b, i) => { b.y = b.y0 + o.k[i] * MARK; }); s.seals.forEach((q, i) => { q.on = !!o.on[i]; q.heat = 0; }); s.mirrors.forEach((m, i) => { m.dir = m.a = o.dir[i]; }); s.ropes.forEach((q, i) => { q.on = !!o.rope[i]; q.heat = 0; });
      s.n = 0;
      lv.rooms.forEach((r, i) => { if (r.buries != null || r.ports.some(p => p.buries != null)) if (o.f[i] > r.cap * .75) { const m = lv.mirrors[r.buries]; for (let k = 0; k < 40; k++) { s.x[s.n] = m.x - 2.5 + k % 6; s.y[s.n++] = m.y - 3 + (k / 6 | 0); } } });
      s.light();
      const hot = s.seals.filter(q => q.on && q.heat > 0), burn = s.ropes.filter(q => q.on && q.heat > 0);
      if (s.lit > .5) return true;
      if (!hot.length && !burn.length) return false;
      hot.forEach(q => { o.on[q.id] = 0; o.log.push('w' + q.id); }); burn.forEach(q => { o.rope[q.id] = 0; o.log.push('b' + q.id); });
    }
    return false;
  };
  const key = o => o.on.join('') + o.dir.map(d => d > 0 ? 'a' : 'b').join('') + o.rope.join('') + o.k.map(v => v.toFixed(1)).join() + o.f.map(v => v.toFixed(1)).join() + o.c.join();
  if (settle(init)) return { bad: 'won at start' };
  if (init.log.length) return { bad: 'moves by itself ' + init.log };
  const root = { o: init, path: [], next: [] }, all = new Map([[key(init), root]]), wins = [];
  const acts = [...lv.seals.flatMap((q, i) => q.wax ? [] : [i]), ...lv.mirrors.flatMap((m, i) => m.turn ? ['m' + i] : [])];
  for (const c of all.values()) {
    if (all.size > limit) return { bad: 'too many' };
    for (const a of acts) {
      if (a[0] !== 'm' && !c.o.on[a]) continue;
      const o = copy(c.o); if (a[0] === 'm') { const i = +a.slice(1); o.dir[i] = -o.dir[i]; } else o.on[a] = 0;
      const won = settle(o), path = [...c.path, a];
      if (won) { wins.push({ path, log: o.log }); c.next.push([a, null]); continue; }
      const k = key(o); let to = all.get(k); if (!to) all.set(k, to = { o, path, next: [] }); c.next.push([a, to]);
    }
  }
  const list = [...all.values()], far = new Map([[null, 0]]);
  for (let ch = true; ch;) { ch = false; for (const c of list) for (const [, to] of c.next) if (far.has(to) && far.get(to) + 1 < (far.get(c) ?? 1e9)) { far.set(c, far.get(to) + 1); ch = true; } }
  if (!far.has(root)) return { bad: 'cannot be won', states: list.length };
  let v = new Map(list.map(c => [c, 0]));
  for (let i = 0; i < 60; i++) v = new Map(list.map(c => [c, c.next.length ? c.next.reduce((t, [, x]) => t + (x ? v.get(x) : 1), 0) / c.next.length : 0]));
  const best = wins.reduce((a, b) => b.path.length < a.path.length ? b : a);
  // how many of the first moves already lose, and how many different sets of seals win
  const first = root.next.filter(([, to]) => far.has(to)).length / root.next.length, sets = new Set(wins.filter(w => w.path.length <= best.path.length + 1).map(w => [...w.path].sort().join()));
  return { states: list.length, alive: far.size - 1, luck: +(v.get(root) * 100).toFixed(1), len: far.get(root), best: best.path.join(), log: best.log, first, sets: sets.size, wins, root, lost: c => !far.has(c) };
}
