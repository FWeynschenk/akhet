// Builds a tomb: what is carved out, where the sand lies, what stands on it.
// Sizes of rooms are worked out from the number of marks a pillar should sink when they fill.
// Next to the shapes it keeps `rooms`: how much each holds and which seals lead to it, so tools/quick.mjs can reason about a tomb without any grains.
import { rect, MARK, TOP, W } from './sim.js';

export const PW = 11.2, SW = 11.7, PER = 57.6;    // pillar and shaft width, sand per mark
const DOOR = 3;                                  // sill of a high door, below the pillar that shuts it
const LOOSE = 1.045;                             // poured sand lies a little looser
export const stop = k => 6.9 + MARK * k;         // height of a mirror whose pillar has sunk k marks

const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;

// Collects a level. All the helpers push into it.
export class Plan {
  constructor(o) { Object.assign(this, { open: [], sand: [], pillars: [], seals: [], mirrors: [], ropes: [], tallies: [], shafts: [], suns: [], goals: [], rooms: [], tune: [], ...o }); }
  carve(p) { this.open.push(p); return this; }
  // A pillar in its shaft. k: mark it starts at, sink: marks it can sink, h: its height
  pillar(x, { k = 0, sink = 5, h = 5 * sink + 3, from = TOP - 4, dir, turn, glass, hang, drop = 0, win, top, spare = 7, land } = {}) {
    const y = 10 + MARK * k, id = this.pillars.length, base = y + h, floor = base + (hang ? 1 + drop * MARK : sink * MARK + spare);
    this.pillars.push({ x, y, w: PW, h, hang, floor, win: win && MARK * win - 3.1, min: hang ? undefined : -99, max: hang && drop ? y + drop * MARK : land ? y + sink * MARK : floor - h - .5, mass: hang ? 45 : 90 });
    this.carve(rect(x - SW / 2, top ?? from, x + SW / 2, floor));
    this.shafts.push({ x, k, sink, y0: y - 3.1, hang, drop });
    if (!hang) this.sand.push(rect(x - SW / 2, base + .3, x + SW / 2, floor));
    if (dir) this.mirrors.push({ on: id, dir, turn, glass });
    return { id, x, base, sink, floor, l: x - SW / 2, r: x + SW / 2 };
  }
  // marks of sand for the next room, corrected by what tools/tune.mjs measured
  cap(marks) { const i = this.rooms.length; this.rooms.push({ cap: marks, ports: [] }); return marks * PER * LOOSE * (this.tune[i] ?? 1); }
  port(from, more) { const r = this.rooms[this.rooms.length - 1]; r.ports.push({ seal: this.seals.length - 1, from: from.id, ...more }); const t = this.tallies[this.tallies.length - 1]; r.at ||= [t.x, t.y - 4.5]; return r; }
  // Room straight under a floor opening
  under(p, marks, { w = 16, seal = {}, dx = 0, ow = 6 } = {}) {
    const x = p.x + dx, y = p.floor + 2.6;
    this.carve(rect(x - ow / 2, p.floor - .5, x + ow / 2, y + .5));
    this.room(x, y, this.cap(marks) - ow * 2.3, w, ow, marks);
    this.seals.push({ x, y: p.floor + 1.3, w: ow + .6, h: 2.4, ...seal }); this.port(p);
    return this;
  }
  room(x, y, a, w, ow, marks, lean = 0, n = marks) {
    if (this.fit) while (w > 6.6 && (w - ow) / 2 * .62 * (w + ow) / 2 + w > a) w -= .5;   // narrower until it holds no more than it should
    this.wide = w;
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
  aside(p, side, marks, { run = 9, w = 14, lean = 0, seal = {}, y = p.floor, drop = 1.05, until } = {}) {
    const x0 = side < 0 ? p.l : p.r, t = 6.4, x1 = x0 + side * run, y1 = y + (run - 3) * drop;
    const ch = [[x0 - side * .6, y - t], [x1 + side * 3, y1 - t + 3 * drop + 1.5], [x1 + side * 3, y1 + 1], [x1 - side * 3, y1 + 1], [x0 + side * (until == null ? .2 : 1.6), y], [x0 - side * .6, y]];
    this.carve(ch);
    const end = this.room(x1, y1, this.cap(marks) - area(ch) * .86, w, 6, marks, lean);
    this.seals.push({ x: x0 + side * 1.3, y: y - t / 2 + side * 0, w: 2.4, h: t + 1.6, ...seal });
    Object.assign(this.port(p, { until }), { x: x1, y: y1, w: this.wide, side, end });
    return this;
  }
  // The same, but its door is higher up: once the pillar has sunk m marks it stands in front of it
  door(p, side, marks, m, o = {}) { return this.aside(p, side, marks, { y: p.base + m * MARK + DOOR, until: m, ...o }); }
  // Store above the last room, with a seal of its own at the bottom. Its sand falls into that room and takes up space.
  silo(marks, { w = 9, dx, up = 5, seal = {}, n = marks } = {}) {
    const r = this.rooms[this.rooms.length - 1], i = this.rooms.length - 1, x = r.x + (dx ?? r.side * (r.w / 2 - 2.6)), y = r.y - up, ow = 4.4, g = (w - ow) / 2 * .8;
    const a = marks * PER * (this.tune['s' + i] ?? 1), y0 = y - g - (a - g * (w + ow) / 2) / w;
    this.carve([[x - w / 2, y0 - 1.5], [x + w / 2, y0 - 1.5], [x + w / 2, y - g], [x + ow / 2, y], [x + ow / 2, r.y + r.w * .31 + 1], [x - ow / 2, r.y + r.w * .31 + 1], [x - ow / 2, y], [x - w / 2, y - g]]);
    this.sand.push([[x - w / 2, y0], [x + w / 2, y0], [x + w / 2, y - g], [x + ow / 2, y], [x - ow / 2, y], [x - w / 2, y - g]]);
    this.tallies.push({ x, y: y0 - 4, n }); this.seals.push({ x, y: y + 1.2, w: ow + 1.2, h: 2.4, ...seal });
    r.ports.push({ seal: this.seals.length - 1, silo: marks }); r.store = [x, y - g - 2];
    return this;
  }
  hall(k, x0, x1, hh = 2.5) { const y = stop(k); return this.carve(rect(x0, y - hh, x1, y + hh)); }
  duct(x, y0, y1, hw = 2.5) { return this.carve(rect(x - hw, y0, x + hw, y1)); }
  // Light leaves pillar p at stop k, goes down a duct at xd and meets wax in the wall of q. Behind the wax: sand.
  conduit(p, side, k, xd, q, wall, marks, { y = q.floor, w = 13, n = marks } = {}) {
    const wx = wall < 0 ? q.l : q.r, into = -wall, far = xd - into * 2.5, end = far + into * w;
    this.hall(k, p.x, xd + side * 2.5).mirror(xd, stop(k), -side).duct(xd, stop(k) - 2.5, y - 1);
    this.mirror(xd, y - 4, -into).carve(rect(...[far, wx + into * .5].sort((a, b) => a - b).flatMap((v, i) => [v, i ? y : y - 6.5])));
    const a = this.cap(marks) - Math.abs(wx - far) * 5.6, y1 = y + a / w;
    this.carve(rect(Math.min(far, end), y - 2, Math.max(far, end), y1));
    this.tallies.push({ x: (far + end) / 2, y: y1 + 3, n });
    this.deep = Math.max(this.deep || 0, y1);
    this.seals.push({ x: wx + wall * 1.3, y: y - 3.2, w: 2.4, h: 8, wax: true }); this.port(q).lit = true;
    return this;
  }
  // The room at the foot of a duct, open to pillar p as well: clay on its side, wax on the other.
  cellar(p, q, k, xd, marks, w, n = marks) {
    const y = q.floor, y1 = y + (this.cap(marks) - (q.l - p.r) * 5.4) / w, m = (p.r + q.l) / 2;
    this.hall(k, p.x, xd + 2.5).mirror(xd, stop(k), -1).duct(xd, stop(k) - 2.5, y - 1).mirror(xd, y - 4, -1);
    this.carve(rect(p.r - .5, y - 6.5, q.l + .5, y)).carve(rect(m - w / 2, y - 2, m + w / 2, y1));
    this.tallies.push({ x: m, y: y1 + 3, n });
    this.seals.push({ x: p.r + 1.3, y: y - 3.2, w: 2.4, h: 8 }); this.port(p).buries = this.mirrors.length - 1; this.seals.push({ x: q.l - 1.3, y: y - 3.2, w: 2.4, h: 8, wax: true }); this.port(q);
    return this;
  }
  // Low passage between two pillars with a pit in its floor
  pit(p, q, marks, { w = 9, n = marks } = {}) {
    const y = q.floor, m = (p.r + q.l) / 2, y1 = y + Math.max(1.5, (this.cap(marks) - (q.l - p.r) * 4.7) / w);
    this.carve(rect(p.r - .5, y - 5.6, q.l + .5, y)).carve(rect(m - w / 2, y - 2, m + w / 2, y1));
    this.tallies.push({ x: m, y: y1 + 3, n });
    this.seals.push({ x: p.r + 1.3, y: y - 2.8, w: 2.4, h: 7 }); this.port(p); this.seals.push({ x: q.l - 1.3, y: y - 2.8, w: 2.4, h: 7 }); this.port(q);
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
    const end = this.room(x, y1, this.cap(marks) - used * .95, w, 6, marks, 0, n);
    this.seals.push({ x: p.r + 1.3, y: yp - t / 2, w: 2.4, h: t + 1.6, ...seals[0] }); this.port(p);
    this.seals.push({ x: q.l - 1.3, y: yq - t / 2, w: 2.4, h: t + 1.6, ...seals[1] }); Object.assign(this.port(q), { x, y: y1, w: this.wide, side: 1, end });
    return this;
  }
  mirror(x, y, dir, o = {}) { this.mirrors.push({ x, y, dir, len: 3.45, ...o }); return this; }
  falcon(x, k, { up = 7, face = -1 } = {}) {
    const y = stop(k);
    this.goals.push({ x, y, r: 3, face });
    return this.carve([[x - 7, y - up + 2], [x - 4, y - up], [x + 4, y - up], [x + 7, y - up + 2], [x + 7, y + 12], [x - 7, y + 12]]);
  }
  sun(x, o = {}) { this.suns.push({ x, y: TOP - 20, dx: 0, dy: 1, ...o }); return this; }
  rope(p, q, dry) { this.ropes.push([p.id, q.id, dry]); return this; }
  // Mirror image, left for right
  flip() {
    const X = x => W - x, f = o => { o.x = X(o.x); }, P = a => { a.forEach(p => { p.forEach(c => { c[0] = X(c[0]); }); p.reverse(); }); };
    P(this.open); P(this.sand); for (const k of ['pillars', 'seals', 'tallies', 'shafts', 'suns', 'goals']) this[k].forEach(f);
    this.mirrors.forEach(m => { if (m.on == null) f(m); m.dir = -m.dir; }); this.goals.forEach(g => { g.face = -g.face; }); for (const r of this.rooms) for (const q of [r.at, r.store]) if (q) q[0] = X(q[0]);
    return this;
  }
  done() { const m = Math.max(...this.open.flat().map(p => p[1])); this.depth = m + 7; return this; }
}
