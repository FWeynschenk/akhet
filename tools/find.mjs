// node tools/find.mjs <out.json> <seconds> [chapter...]  looks for tombs worth solving.
// Lets the ground plans in src/shapes.js pick their numbers at random, throws out what leaks, overlaps or cannot be read,
// and keeps what is hard: few ways to win, several moves deep, and really about what the chapter is about.
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import { cpus } from 'os'; import { writeFileSync } from 'fs';
import { Plan } from '../src/plan.js'; import * as SHAPES from '../src/shapes.js'; import { W, TOP, field } from '../src/sim.js'; import { quick } from './quick.mjs';
import { ASK } from './wanted.mjs';

const CS = .5, GW = W / CS + 1;
// Does it hold sand where it should? Returns what is wrong, or nothing.
export function faults(lv, f) {
  const at = (x, y) => f[Math.round((y - TOP) / CS) * GW + Math.round(x / CS)], sealed = (x, y, e = .6) => lv.seals.some(s => Math.abs(x - s.x) < s.w / 2 + e && Math.abs(y - s.y) < s.h / 2 + e);
  for (const p of lv.open) for (const [x, y] of p) if (x < 1.6 || x > W - 1.6 || y > 101) return 'outside';
  for (const t of lv.tallies) for (const e of [-1, 0, 1]) for (const d of [-1.3, 1.3]) { const x = t.x + e * (t.n * .85 + .3), y = t.y + d; if (x < 1 || x > W - 1 || at(x, y) > -.25) return 'marks not on rock'; }
  for (const p of lv.pillars) if (!p.hang) for (let y = p.y + p.h - .5; y < lv.shafts.find(s => s.x === p.x).floor - .5; y += .5) for (const e of [-1, 1]) { const x = p.x + e * 7; if (at(x, y) > -.2 && !sealed(x, y)) return 'shaft leaks'; }
  for (const g of lv.goals) for (const p of lv.pillars) if (Math.abs(p.x - g.x) < 13 && p.y < g.y + 12) return 'pillar before the falcon';
  for (const m of lv.mirrors) if (m.on != null) for (const o of lv.mirrors) if (o.on == null && Math.hypot(o.x - lv.pillars[m.on].x, o.y - lv.pillars[m.on].y + 3.1) < 4.5) return 'mirrors overlap';
  // rooms, stores and shafts must stay apart with a wall to spare
  const id = new Int32Array(f.length), open = i => f[i] > -.65 && !sealed((i % GW) * CS, (i / GW | 0) * CS + TOP, .55); let n = 0;
  const find = (x, y) => { let i = Math.round((y - TOP) / CS) * GW + Math.round(x / CS); if (f[i] <= 0) return -1; if (id[i]) return id[i]; id[i] = ++n; const st = [i]; while (st.length) { const j = st.pop(); for (const k of [j - 1, j + 1, j - GW, j + GW]) if (k > 0 && k < id.length && !id[k] && open(k)) { id[k] = n; st.push(k); } } return n; };
  const seen = new Set(); for (const p of lv.pillars) seen.add(find(p.x, p.y + p.h - 2));
  for (const r of lv.rooms) { const lit = r.lit || r.buries != null, c = find(...r.at); if (c < 0 || !lit && seen.has(c)) return 'rooms touch'; if (!lit) seen.add(c); if (r.store) { const c2 = find(...r.store); if (c2 < 0 || seen.has(c2)) return 'store touches'; seen.add(c2); } }
  const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
  if (lv.sand.reduce((t, p) => t + area(p), 0) / .66 > 1750) return 'too much sand';
}
// the same shapes on a coarse grid, a hundred times faster than the real distances
export function rough(lv) {
  const GH = f0.length / GW, f = f0.fill(-1);
  for (const p of lv.open) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let j = Math.max(0, Math.ceil((y0 - TOP) / CS)); j <= Math.min(GH - 1, (y1 - TOP) / CS); j++) for (let i = Math.max(0, Math.ceil(x0 / CS)); i <= Math.min(GW - 1, x1 / CS); i++) {
      const x = i * CS, y = j * CS + TOP; let c = false; for (let k = 0, l = p.length - 1; k < p.length; l = k++) if (p[k][1] > y !== p[l][1] > y && x < (p[l][0] - p[k][0]) * (y - p[k][1]) / (p[l][1] - p[k][1]) + p[k][0]) c = !c;
      if (c) f[j * GW + i] = 1;
    }
  }
  for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i; if (f[k] < 0 && (f[k - 1] > 0 || f[k + 1] > 0 || f[k - GW] > 0 || f[k + GW] > 0)) f[k] = -.5; }
  return f;
}
const f0 = new Float32Array(GW * ((112 - TOP) / CS + 1));
const LAYOUT = /^([hx]|ph|px|qx|qh|rh|mx|mw|nw|lx|rx|.*[ru])$/;
export const build = (shape, pick, { flip, tune = {} } = {}) => { const l = new Plan({ fit: true, tune }); SHAPES[shape](l, n => pick[n]); return (flip ? l.flip() : l).done(); };

// what the shortest answer makes use of
export function tags(log, lv, x) {
  const t = new Set(), room = f => lv.rooms.some((r, i) => log.includes('r' + i + ':') && f(r, i));
  if (room(r => r.ports[0].until != null)) t.add('door'); if (/s\d/.test(log)) t.add('silo'); if (/w\d/.test(log)) t.add('wax'); if (/b\d/.test(log)) t.add('burn');
  if (/m/.test(x.best)) t.add('turn'); if (lv.ropes.length) t.add('rope'); if (lv.goals.length > 1) t.add('twin'); if (room(r => r.ports.filter(p => p.from != null).length > 1)) t.add('share'); if (lv.pillars.some(p => p.win)) t.add('win');
  return t;
}

if (!isMainThread && workerData?.find) {
  let sd = workerData.seed; const rnd = () => (sd = sd * 48271 % 2147483647) / 2147483647, any = a => a[rnd() * a.length | 0];
  const { name, until } = workerData, ask = ASK[name], stat = {};
  const grade = q => q.score = Math.min(q.len, 8) * 1.1 - Math.log2(Math.max(.4, q.luck) / 100) * 1.3 + (1 - q.first) * 1.5 - Math.max(0, q.sets - 1) * .35 - Math.max(0, q.states - 260) / 160;
  const run = (shape, old, force) => {
    const pick = {}, v = (n, c) => { if (n in pick) return pick[n]; const lock = ask.set?.[n] ?? c; return pick[n] = old && n in old && rnd() > .22 && lock.includes(old[n]) ? old[n] : any(lock); };
    let lv = null;
    for (let k = 0; k < 60 && !lv; k++) {
      if (k) for (const n in pick) if (LAYOUT.test(n) && rnd() < .5) delete pick[n];
      try { const l = new Plan({ fit: true }); SHAPES[shape](l, v); lv = l.done(); } catch (e) { if (!/too wide|Invalid/.test(e)) throw e; stat.wide = (stat.wide || 0) + 1; continue; }
      if (lv.rooms.length < 3 || lv.seals.length > (ask.seals || 8)) return null;
      const bad = faults(lv, rough(lv)); if (bad) { stat[bad] = (stat[bad] || 0) + 1; lv = null; }
    }
    if (!lv) return stat.never = (stat.never || 0) + 1, null;
    const x = quick(lv, { f: f0, limit: 420 }); if (x.bad) { stat[x.bad.slice(0, 14)] = (stat[x.bad.slice(0, 14)] || 0) + 1; return null; }
    const log = x.log.join(' ') + ' ', T = tags(log, lv, x), plain = () => { const o = structuredClone(lv); o.pillars.forEach(p => { p.win = undefined; }); return !!quick(o, { f: rough(o), limit: 420 }).bad; };
    grade(x); x.about = !!ask.need(T, plain); if (!x.about) x.score -= 5;
    x.fine = x.about && x.len >= (ask.len || 4) && x.luck <= (ask.luck || 15); x.tags = [...T].join(' '); delete x.wins; delete x.root; delete x.lost;
    return { shape, pick, lv, ...x };
  };
  let pool = [], t = 0; const good = new Map();
  while (Date.now() < until) {
    t++; const old = pool.length > 8 && rnd() < .75 ? pool[Math.floor(pool.length * rnd() * rnd())] : null, shape = old?.shape || any(ask.shapes), r = run(shape, old?.pick);
    if (!r) continue;
    // one of each kind, so the pool does not fill up with copies: same plan, same answer length, same rooms
    const kin = b => b.shape === r.shape && b.pick.route === r.pick.route && ((b.best === r.best && b.tags === r.tags) || Object.keys(r.pick).filter(n => !LAYOUT.test(n) && r.pick[n] && b.pick[n] !== r.pick[n]).length < 4), twin = pool.find(kin);
    if (twin && twin.score >= r.score) continue;
    if (r.fine) { const F = field(r.lv.open).f, y = faults(r.lv, F) ? { bad: 1 } : quick(r.lv, { f: F, limit: 420 }); if (y.bad || y.luck !== r.luck) { const w = 'x ' + (y.bad === 1 ? faults(r.lv, F) : y.bad || 'luck'); stat[w] = (stat[w] || 0) + 1; continue; } }
    delete r.lv; pool = pool.filter(b => !kin(b) || b.score > r.score); pool.push(r); pool.sort((a, b) => b.score - a.score); pool = pool.slice(0, 60);
  }
  const best = pool.filter(b => b.fine);
  parentPort.postMessage({ name, best, t, stat });
} else if (isMainThread && process.argv[1]?.endsWith('find.mjs')) {
  const [, , out, secs, ...only] = process.argv, jobs = Object.entries(ASK).filter(([n]) => !only.length || only.includes(n)).flatMap(([n, a]) => [1, 2, 3, 4].map(k => [n, a, k])), all = {}, N = cpus().length;
  await Promise.all([...Array(N)].map(async () => { while (jobs.length) { const [name, ask, seed] = jobs.shift(); await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { find: 1, name, seed: seed * 7919 + (Date.now() % 1e6), until: Date.now() + secs * 1000 } }); w.on('error', no); w.on('message', m => { (all[name] ||= []).push(...m.best); console.log(name, m.t, 'tried', m.best.length, 'kept', m.best.slice(0, 3).map(b => `${b.shape} ${b.score.toFixed(1)} luck ${b.luck} len ${b.len}`).join(' | '), JSON.stringify(m.stat)); ok(); }); }); } }));
  for (const n in all) all[n].sort((a, b) => b.score - a.score);
  writeFileSync(out, JSON.stringify(all));
}
