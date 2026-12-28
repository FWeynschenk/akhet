// Every tomb: what is carved out, where the sand lies, what stands on it.
// Sizes of rooms are worked out from the number of marks a pillar should sink when they fill.
import { rect, MARK, TOP } from './sim.js';

export const PW = 11.2, SW = 11.7, PER = 57.6;    // pillar and shaft width, sand per mark
const LOOSE = 1.045;                             // poured sand lies a little looser
export const stop = k => 6.9 + MARK * k;         // height of a mirror whose pillar has sunk k marks

const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;

// Collects a level. All the helpers push into it.
class Plan {
  constructor(o) { Object.assign(this, { open: [], sand: [], pillars: [], seals: [], mirrors: [], ropes: [], tallies: [], shafts: [], suns: [], ...o }); }
  carve(p) { this.open.push(p); return this; }
  // A pillar in its shaft. k: mark it starts at, sink: marks it can sink, h: its height
  pillar(x, { k = 0, sink = 5, h = 5 * sink + 3, from = TOP - 4, dir, turn, hang, top, spare = 7, land } = {}) {
    const y = 10 + MARK * k, id = this.pillars.length, base = y + h, floor = base + (hang ? 1 : sink * MARK + spare);
    this.pillars.push({ x, y, w: PW, h, hang, min: hang ? undefined : -99, max: land ? y + sink * MARK : floor - h - .5, mass: hang ? 45 : 90 });
    this.carve(rect(x - SW / 2, top ?? from, x + SW / 2, floor));
    this.shafts.push({ x, k, sink, y0: y - 3.1, hang });
    if (!hang) this.sand.push(rect(x - SW / 2, base + .3, x + SW / 2, floor));
    if (dir) this.mirrors.push({ on: id, dir, turn });
    return { id, x, floor, l: x - SW / 2, r: x + SW / 2 };
  }
  // Room straight under a floor opening
  under(p, marks, { w = 16, seal = {}, dx = 0, ow = 6 } = {}) {
    const x = p.x + dx, y = p.floor + 2.6;
    this.carve(rect(x - ow / 2, p.floor - .5, x + ow / 2, y + .5));
    this.room(x, y, marks * PER * LOOSE - ow * 2.3, w, ow, marks);
    this.seals.push({ x, y: p.floor + 1.3, w: ow + .6, h: 2.4, ...seal });
    return this;
  }
  room(x, y, a, w, ow, marks, lean = 0, n = marks) {
    const s = .62, l = w / 2 + lean, r = w / 2 - lean, yl = y + (l - ow / 2) * s, yr = y + (r - ow / 2) * s, e = Math.max(yl, yr);
    const roof = [[x - ow / 2, y], [x + ow / 2, y], [x + r, yr], [x + r, e], [x - l, e], [x - l, yl]];
    const y1 = e + (a - area(roof)) / w;
    if (y1 < e) throw new Error(`room too wide: ${marks} at ${x}`);
    this.carve([[x - ow / 2, y], [x + ow / 2, y], [x + r, yr], [x + r, y1], [x - l, y1], [x - l, yl]]);
    if (marks) this.tallies.push({ x: x + (r - l) / 2, y: y1 + 3, n });
    this.deep = Math.max(this.deep || 0, y1);
    return y1;
  }
  // Room to one side (-1 left, 1 right), down a chute
  aside(p, side, marks, { run = 9, w = 14, lean = 0, seal = {}, y = p.floor, drop = 1.05 } = {}) {
    const x0 = side < 0 ? p.l : p.r, t = 6.4, x1 = x0 + side * run, y1 = y + (run - 3) * drop;
    const ch = [[x0 - side * .6, y - t], [x1 + side * 3, y1 - t + 3 * drop + 1.5], [x1 + side * 3, y1 + 1], [x1 - side * 3, y1 + 1], [x0 + side * .2, y], [x0 - side * .6, y]];
    this.carve(ch);
    this.room(x1, y1, marks * PER * LOOSE - area(ch) * .86, w, 6, marks, lean);
    this.seals.push({ x: x0 + side * 1.3, y: y - t / 2 + side * 0, w: 2.4, h: t + 1.6, ...seal });
    return this;
  }
  hall(k, x0, x1, hh = 2.5) { const y = stop(k); return this.carve(rect(x0, y - hh, x1, y + hh)); }
  duct(x, y0, y1, hw = 2.5) { return this.carve(rect(x - hw, y0, x + hw, y1)); }
  // Light leaves pillar p at stop k, goes down a duct at xd and meets wax in the wall of q. Behind the wax: sand.
  conduit(p, side, k, xd, q, wall, marks, { y = q.floor, w = 13, n = marks } = {}) {
    const wx = wall < 0 ? q.l : q.r, into = -wall, far = xd - into * 2.5, end = far + into * w;
    this.hall(k, p.x, xd + side * 2.5).mirror(xd, stop(k), -side).duct(xd, stop(k) - 2.5, y - 1);
    this.mirror(xd, y - 4, -into).carve(rect(...[far, wx + into * .5].sort((a, b) => a - b).flatMap((v, i) => [v, i ? y : y - 6.5])));
    const a = marks * PER * LOOSE - Math.abs(wx - far) * 5.6, y1 = y + a / w;
    this.carve(rect(Math.min(far, end), y - 2, Math.max(far, end), y1));
    this.tallies.push({ x: (far + end) / 2, y: y1 + 3, n });
    this.deep = Math.max(this.deep || 0, y1);
    this.seals.push({ x: wx + wall * 1.3, y: y - 3.2, w: 2.4, h: 8, wax: true });
    return this;
  }
  // The room at the foot of a duct, open to pillar p as well: clay on its side, wax on the other.
  cellar(p, q, k, xd, marks, w, n = marks) {
    const y = q.floor, y1 = y + (marks * PER * LOOSE - (q.l - p.r) * 5.4) / w, m = (p.r + q.l) / 2;
    this.hall(k, p.x, xd + 2.5).mirror(xd, stop(k), -1).duct(xd, stop(k) - 2.5, y - 1).mirror(xd, y - 4, -1);
    this.carve(rect(p.r - .5, y - 6.5, q.l + .5, y)).carve(rect(m - w / 2, y - 2, m + w / 2, y1));
    this.tallies.push({ x: m, y: y1 + 3, n });
    this.seals.push({ x: p.r + 1.3, y: y - 3.2, w: 2.4, h: 8 }, { x: q.l - 1.3, y: y - 3.2, w: 2.4, h: 8, wax: true });
    return this;
  }
  // Low passage between two pillars with a pit in its floor
  pit(p, q, marks, { w = 9, n = marks } = {}) {
    const y = q.floor, m = (p.r + q.l) / 2, y1 = y + Math.max(1.5, (marks * PER * LOOSE - (q.l - p.r) * 4.7) / w);
    this.carve(rect(p.r - .5, y - 5.6, q.l + .5, y)).carve(rect(m - w / 2, y - 2, m + w / 2, y1));
    this.tallies.push({ x: m, y: y1 + 3, n });
    this.seals.push({ x: p.r + 1.3, y: y - 2.8, w: 2.4, h: 7 }, { x: q.l - 1.3, y: y - 2.8, w: 2.4, h: 7 });
    return this;
  }
  // Room between two pillars, a chute from each
  between(p, q, marks, { w = 14, x = (p.r + q.l) / 2, seals = [{}, {}], n = marks, slope = .8, yp = p.floor, yq = q.floor } = {}) {
    const t = 6, y1 = Math.max(yp + (x - p.r - 3) * slope, yq + (q.l - x - 3) * slope);
    let used = 0;
    for (const [x0, y, s] of [[p.r, yp, 1], [q.l, yq, -1]]) {
      const ch = [[x0 - s * .6, y - t], [x + s * 3, y1 - t + 2], [x + s * 3, y1 + 1], [x - s * 3, y1 + 1], [x0 + s * .2, y], [x0 - s * .6, y]];
      this.carve(ch); used += area(ch) * .8;
    }
    this.room(x, y1, marks * PER * LOOSE - used * .95, w, 6, marks, 0, n);
    this.seals.push({ x: p.r + 1.3, y: yp - t / 2, w: 2.4, h: t + 1.6, ...seals[0] }, { x: q.l - 1.3, y: yq - t / 2, w: 2.4, h: t + 1.6, ...seals[1] });
    return this;
  }
  mirror(x, y, dir, o = {}) { this.mirrors.push({ x, y, dir, len: 3.45, ...o }); return this; }
  falcon(x, k, { up = 7, face = -1 } = {}) {
    const y = stop(k);
    this.goal = { x, y, r: 3, face };
    return this.carve([[x - 7, y - up + 2], [x - 4, y - up], [x + 4, y - up], [x + 7, y - up + 2], [x + 7, y + 12], [x - 7, y + 12]]);
  }
  sun(x, o = {}) { this.suns.push({ x, y: TOP - 20, dx: 0, dy: 1, ...o }); return this; }
  done() { const m = Math.max(...this.open.flat().map(p => p[1])); this.depth = m + 7; return this; }
}

export const LEVELS = [
  () => {
    const l = new Plan({ name: 'The first seal', sky: 'dawn' }), p = l.pillar(37, { sink: 2, h: 27, dir: -1 });
    return l.under(p, 2, { w: 20 }).hall(2, 42, 66).falcon(72, 2).sun(37).done();
  },
  () => {
    const l = new Plan({ name: 'One, two, three', sky: 'morning' }), p = l.pillar(46, { sink: 6, h: 25, dir: -1 });
    return l.aside(p, -1, 3, { w: 16, run: 12 }).under(p, 1, { w: 11 }).aside(p, 1, 2, { w: 14, run: 12 })
      .hall(4, 51, 72).falcon(78, 4).sun(46).done();
  },
  () => {
    const l = new Plan({ name: 'Wax', sky: 'noon' }), p = l.pillar(24, { sink: 6, h: 28, dir: -1 });
    l.aside(p, -1, 2, { w: 12, run: 8 }).under(p, 1, { w: 11 }).aside(p, 1, 3, { w: 15, run: 11 });
    const q = l.pillar(64, { k: 3.4, sink: 2, h: 14, top: 24 });
    l.conduit(p, 1, 2, 44, q, -1, 2);
    return l.hall(5, 29, 84).falcon(88, 5).sun(24).done();
  },
  () => {
    const l = new Plan({ name: 'Neighbours', sky: 'afternoon' });
    const p = l.pillar(29, { k: 1, sink: 5, h: 22, dir: -1 }), q = l.pillar(65, { k: 1, sink: 5, h: 22, dir: 1, top: 3.4 });
    l.aside(p, -1, 1, { w: 9, run: 5 }).under(p, 2, { w: 14 }).between(p, q, 3.3, { w: 11, n: 3 }).under(q, 1, { w: 11 }).aside(q, 1, 4, { w: 17, run: 12 });
    return l.hall(4, 34, 60).mirror(65, stop(0), 1).hall(0, 60, 84).falcon(90, 0, { up: 5 }).sun(29).done();
  },
  () => {
    const l = new Plan({ name: 'What is left', sky: 'dusk' });
    const p = l.pillar(26, { k: 1, sink: 3, h: 28, dir: -1, land: true, spare: 5 }), q = l.pillar(66, { k: 1, sink: 5, h: 25, dir: 1, top: 3.4 });
    l.aside(p, -1, 1, { w: 9, run: 5 }).between(p, q, 6.1, { w: 20, n: 5 }).under(q, 1, { w: 11 }).aside(q, 1, 4, { w: 17, run: 12 });
    return l.hall(4, 31, 61).mirror(66, stop(0), 1).hall(0, 61, 84).falcon(90, 0, { up: 5 }).sun(26).done();
  },
  () => {
    const l = new Plan({ name: 'Turn your back', sky: 'dawn' }), p = l.pillar(48, { sink: 6, h: 30, dir: -1, turn: true });
    l.conduit(p, -1, 1, 24, p, -1, 1.6, { n: 2 });
    l.under(p, 1, { w: 11 }).aside(p, 1, 2, { w: 14, run: 12 });
    return l.hall(5, 53, 76).falcon(82, 5).sun(48).done();
  },
  () => {
    const l = new Plan({ name: 'Two on a rope', sky: 'morning' });
    const p = l.pillar(28, { sink: 6, h: 30, dir: -1 }), q = l.pillar(64, { k: 6, sink: 0, h: 20, dir: 1, hang: true, top: 3.4 });
    l.ropes.push([p.id, q.id]);
    l.aside(p, -1, 2, { w: 14, run: 9 }).under(p, 1, { w: 11 }).aside(p, 1, 4, { w: 18, run: 13 });
    return l.hall(3, 33, 59).mirror(64, stop(0), 1).hall(0, 59, 84).falcon(90, 0, { up: 5 }).sun(28).done();
  },
  () => {
    const l = new Plan({ name: 'Before the flood', sky: 'noon' });
    const p = l.pillar(29, { sink: 6, h: 28, dir: -1 }), q = l.pillar(66, { k: 3, sink: 2, h: 33, top: 24, land: true });
    l.aside(p, -1, 2, { w: 14, run: 9 }).under(p, 1, { w: 11 }).cellar(p, q, 2, 50, 3.75, 17, 4);
    return l.hall(5, 34, 84).falcon(90, 5).sun(29).done();
  },
  () => {
    const l = new Plan({ name: 'One tap', sky: 'afternoon' });
    const p = l.pillar(34, { sink: 6, h: 28, dir: -1, turn: true }), q = l.pillar(68, { k: 6, sink: 0, h: 20, dir: -1, turn: true, hang: true });
    l.ropes.push([p.id, q.id]);
    l.under(p, 1, { w: 11 }).conduit(p, -1, 1, 14, p, -1, 1.7, { n: 2, w: 12 }).conduit(q, -1, 3, 52, p, 1, 1.7, { y: p.floor, n: 2, w: 12 });
    return l.hall(1, 73, 84).falcon(90, 1).sun(34).sun(68).done();
  },
  () => {
    const l = new Plan({ name: 'A conversation', sky: 'dusk' });
    const p = l.pillar(31, { sink: 5, h: 28, dir: -1 }), q = l.pillar(68, { sink: 5, h: 28, dir: 1, turn: true });
    l.aside(p, -1, 4, { w: 17, run: 11 }).under(p, 1, { w: 11 }).under(q, 1, { w: 11 }).aside(q, 1, 2, { w: 14, run: 10 });
    l.conduit(p, 1, 3, 53.5, q, -1, 1.7, { n: 2, w: 9.5 }).conduit(q, -1, 1, 45.5, p, 1, 1.7, { n: 2, w: 9.5 });
    return l.hall(5, 73, 84).falcon(90, 5).sun(31).sun(68).done();
  },
  () => {
    const l = new Plan({ name: 'The lender', sky: 'dawn' });
    const p = l.pillar(34, { sink: 6, h: 28, dir: -1, turn: true }), q = l.pillar(67, { k: 1, sink: 5, h: 28, dir: 1, top: 3.4 });
    l.conduit(p, -1, 1, 14, p, -1, 1.7, { n: 2, w: 12 }).under(p, 1, { w: 11 }).pit(p, q, 1.85, { n: 2 });
    l.under(q, 1, { w: 11 }).aside(q, 1, 3, { w: 16, run: 11 });
    return l.hall(5, 39, 62).mirror(67, stop(0), 1).hall(0, 62, 84).falcon(90, 0, { up: 5 }).sun(34).done();
  },
  () => {
    const l = new Plan({ name: 'Horizon', sky: 'moon' });
    const p = l.pillar(20, { sink: 6, h: 28, dir: -1 }), q = l.pillar(50, { k: 3, sink: 2, h: 33, top: 24, land: true }), r = l.pillar(80, { k: 2, sink: 5, h: 23, dir: 1, top: 3.4 });
    l.aside(p, -1, 1, { w: 9, run: 5 }).under(p, 2, { w: 12 }).cellar(p, q, 2, 36, 5.1, 13, 5);
    l.pit(q, r, 2).under(r, 1, { w: 11 }).aside(r, 1, 4, { w: 11, run: 6 });
    return l.hall(5, 25, 75).mirror(80, stop(0), -1).hall(0, 55, 75).falcon(50, 0, { up: 5, face: 1 }).sun(20).done();
  },
];
