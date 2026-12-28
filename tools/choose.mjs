// node tools/choose.mjs <out.json> <chapter:count> ... -- <found.json> ...
// Takes the hardest tombs that differ from each other, measures out their rooms with real sand, and keeps those that hold up.
import { Worker, isMainThread, parentPort } from 'worker_threads'; import { cpus } from 'os'; import { readFileSync, writeFileSync } from 'fs';
import { build, faults } from './find.mjs'; import { field } from '../src/sim.js'; import { quick } from './quick.mjs'; import { tune } from './tune.mjs';

if (!isMainThread) parentPort.on('message', c => { let r; try { const make = t => build(c.shape, c.pick, { tune: t, flip: c.flip }); const f = l => faults(l, field(l.open).f); r = { bad: f(make({})) }; if (!r.bad) r = tune(make); if (!r.bad) { const l = make(r.t), q = f(l) ? { bad: f(l) } : quick(l); if (q.bad || q.luck !== c.luck) r.bad = 'plays differently: ' + (q.bad || q.luck); } } catch (e) { r = { bad: e.message.split('\n')[0] }; } parentPort.postMessage(r); });
else {
  const args = process.argv.slice(3), cut = args.indexOf('--'), found = {}; for (const f of args.slice(cut + 1)) { const o = JSON.parse(readFileSync(f)); for (const k in o) (found[k] ||= []).push(...o[k]); }
  const LAY = /^([hx]|ph|px|qx|qh|rh|mx|mw|nw|lx|rx|.*[ru])$/, used = (p, k) => !(k.length > 1 && /[srmuwc]$/.test(k) && p[k.slice(0, -1)] === 0) && p[k],   // what a room that is not there would have been does not count
    apart = (a, b) => a.shape === b.shape && (a.luck === b.luck || a.best === b.best) ? 0 : (a.shape !== b.shape ? 9 : 0) + [...new Set([...Object.keys(a.pick), ...Object.keys(b.pick)])].filter(k => !LAY.test(k) && (used(a.pick, k) || 0) !== (used(b.pick, k) || 0)).length + a.tags.split(' ').filter(t => !b.tags.includes(t)).length * 2;
  const pool = cpus().map(() => new Worker(new URL(import.meta.url))), free = [...pool], line = [];
  const memo = new URL('.tuned.json', import.meta.url); let seen = {}; try { seen = JSON.parse(readFileSync(memo)); } catch {}
  const ask = async c => { const k = JSON.stringify([c.shape, c.flip, c.pick]); if (!seen[k]) { seen[k] = await work(c); writeFileSync(memo, JSON.stringify(seen)); } return seen[k]; };
  const work = c => new Promise(ok => { const go = w => { w.once('message', r => { ok(r); const n = line.shift(); if (n) n(w); else free.push(w); }); w.postMessage(c); }; const w = free.pop(); if (w) go(w); else line.push(go); });
  const out = {}, until = Date.now() + 1000 * (process.env.SECS || 100);
  await Promise.all(args.slice(0, cut).map(async a => {
    const [name, n] = a.split(':'), all = (found[name] || []).sort((x, y) => y.score - x.score), mid = all.splice(all.length * .45 | 0), list = all.flatMap((x, i) => mid[i] ? [x, mid[i]] : [x]).concat(mid.slice(all.length)),   // hard and less hard by turns
      kept = out[name] = [], why = {}; let side = name.length;
    while (kept.length < n && list.length && Date.now() < until) {
      const some = []; for (let i = 0; i < list.length && some.length < Math.min(3, n - kept.length); i++) if ([...kept, ...some].every(k => apart(k, list[i]) >= (process.env.APART || 6))) some.push(...list.splice(i--, 1)); if (!some.length) break;
      for (const c of some) c.flip = !!(side++ & 1);
      const rs = await Promise.all(some.map(ask)); rs.forEach((r, i) => { if (r.bad) why[r.bad.slice(0, 24)] = (why[r.bad.slice(0, 24)] || 0) + 1; else kept.push({ ...some[i], tune: r.t, worst: r.worst }); });
    }
    console.log(name, kept.length, 'kept', kept.map(k => `${k.shape} luck ${k.luck} len ${k.len} [${k.tags}]`).join(' | '), JSON.stringify(why));
  }));
  writeFileSync(process.argv[2], JSON.stringify(out)); pool.forEach(w => w.terminate()); process.exit();
}
