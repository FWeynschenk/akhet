// Breaks each seal of a tomb by itself in the real physics and corrects the size of its room until the pillar sinks as many marks as it should.
// Used by tools/choose.mjs. Returns the corrections, or what is wrong.
import { Sim, MARK } from '../src/sim.js';
import { settle } from './settle.mjs';

export function tune(build, rounds = 4) {
  const t = {}, off = {}, done = new Set(); let bad = '';   // off: how far each room still is from what it should hold
  for (let k = 0; k < rounds; k++) {
    const lv = build(t), s = new Sim(lv); settle(s); const start = s.save(); let again = false;
    if (s.bodies.some((b, i) => Math.abs(b.y - lv.pillars[i].y) > .3 * MARK)) return { bad: 'does not stand where it should' };
    const run = seals => { s.load(start); const y = s.bodies.map(b => b.y); for (const i of seals) { s.open(s.seals[i]); settle(s); } return s.bodies.map((b, i) => (b.y - y[i]) / MARK); };
    lv.rooms.forEach((r, i) => {
      if (done.has(i)) return; done.add(i); off[i] = 0;
      const ports = r.ports.filter(p => p.silo == null), store = r.ports.find(p => p.silo);
      const p = ports.sort((a, b) => room(b) - room(a))[0], b = lv.pillars[p.from]; function room(p) { return Math.min((lv.pillars[p.from].max - lv.pillars[p.from].y) / MARK, p.until ?? 99); }
      const can = room(p), e = r.cap - run([p.seal])[p.from];
      if (can > r.cap + .4 && Math.abs(e) > .07) { t[i] = (t[i] ?? 1) + e / r.cap * .95; again = true; done.delete(i); }
      if (can > r.cap + .4) off[i] = Math.abs(e);
      if (store) { const f = r.cap - store.silo - run([store.seal, p.seal])[p.from]; if (can > r.cap - store.silo + .4) { if (Math.abs(f) > .1) { t['s' + i] = Math.max(.6, (t['s' + i] ?? 1) - (f - e) / store.silo * .8); again = true; done.delete(i); } off[i] = Math.max(off[i], Math.abs(f)); } }
    });
    if (!again) break;
  }
  const worst = Math.max(0, ...Object.values(off));
  if (worst > .24) bad = 'cannot be measured out: ' + worst.toFixed(2);
  return { t: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, +v.toFixed(3)])), worst, bad };
}
