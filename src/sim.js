// The physics: some thousand grains (position based, with friction), stone pillars that
// float on them, clay and wax seals, ropes, and sunlight traced through what is left open.
// No graphics here, so the solver in tools/ plays the very same game.
// World: 100 wide, 104 deep, y points down, y = 0 is the desert floor.

export const W = 100, H = 112, TOP = -10, R = .5, RMIN = .36, MARK = 5;
const CS = .5, GW = W / CS + 1, GH = (H - TOP) / CS + 1;
const SUB = 4, IT = 2, DT = 1 / 60 / SUB, G = 120, VMAX = 70, MU = .42, MUW = .18;
const D = 2 * R, CELL = D, NX = Math.ceil(W / CELL) + 2, NY = Math.ceil((H - TOP) / CELL) + 2;
export const RAYS = 7, BEAM = 1.2;           // rays per beam, half its width
export const WIN = 2.2, STRAND = 4.7;        // half the height of a window in a pillar; ropes hang this far from its middle
const OX = W / 1 + 1;                          // sand density grid for light, 1 unit cells

const inside = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// Exact distance to the outline of the union of all carved shapes, positive in the open.
export function field(shapes) {
  const segs = [];
  shapes.forEach((s, a) => s.forEach((p, i) => {
    const q = s[(i + 1) % s.length], cut = [0, 1];
    shapes.forEach((o, b) => {
      if (a !== b) o.forEach((u, k) => {
        const v = o[(k + 1) % o.length], rx = q[0] - p[0], ry = q[1] - p[1], sx = v[0] - u[0], sy = v[1] - u[1];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-9) return;
        const t = ((u[0] - p[0]) * sy - (u[1] - p[1]) * sx) / den, w = ((u[0] - p[0]) * ry - (u[1] - p[1]) * rx) / den;
        if (t > 0 && t < 1 && w >= -1e-6 && w <= 1 + 1e-6) cut.push(t);
      });
    });
    cut.sort((m, n) => m - n);
    for (let k = 0; k < cut.length - 1; k++) {
      if (cut[k + 1] - cut[k] < 1e-6) continue;
      const m = (cut[k] + cut[k + 1]) / 2, mx = p[0] + (q[0] - p[0]) * m, my = p[1] + (q[1] - p[1]) * m;
      if (shapes.some((o, b) => b !== a && inside(o, mx, my))) continue;
      const at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      segs.push([...at(cut[k]), ...at(cut[k + 1])]);
    }
  }));
  const f = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CS, y = j * CS + TOP;
    let d = 1e9;
    for (const [ax, ay, bx, by] of segs) {
      const ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)));
      const ex = ax + ux * t - x, ey = ay + uy * t - y;
      d = Math.min(d, ex * ex + ey * ey);
    }
    f[j * GW + i] = Math.sqrt(d) * (shapes.some(s => inside(s, x, y)) ? 1 : -1);
  }
  return { f, w: GW, h: GH, cs: CS, top: TOP, segs };
}

function at(F, x, y) {
  let u = x / CS, v = (y - TOP) / CS;
  u = u < 0 ? 0 : u > GW - 1.001 ? GW - 1.001 : u; v = v < 0 ? 0 : v > GH - 1.001 ? GH - 1.001 : v;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GW + i;
  return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + GW] * (1 - a) + F[k + GW + 1] * a) * b;
}

const KEYS = ['x', 'y', 'px', 'py', 'vx', 'vy', 'tag', 'r'];
let seed = 1;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export class Sim {
  constructor(lv) {
    this.lv = lv;
    this.F = field(lv.open);
    this.f = this.F.f;
    this.seals = lv.seals.map((s, i) => ({ id: i, wax: false, ...s, on: true, heat: 0 }));
    this.bodies = lv.pillars.map((p, i) => ({
      id: i, x: p.x, y: p.y, w: p.w, h: p.h, py: p.y, vy: 0, im: 1 / (p.mass || 90), hang: !!p.hang,
      min: p.min ?? -1e3, max: p.max ?? 1e3, y0: p.y, win: p.win, floor: p.floor ?? H,
    }));
    this.ropes = (lv.ropes || []).map(([a, b, dry], id) => ({ id, a, b, dry: !!dry, on: true, heat: 0, sum: lv.pillars[a].y + lv.pillars[b].y }));
    this.mirrors = lv.mirrors.map((m, i) => ({ id: i, len: 3.45, ...m, dir: m.dir, a: m.dir }));   // dir +1: "/", -1: "\"
    this.count = new Uint16Array((W + 1) * (H - TOP + 1));
    this.head = new Int32Array(NX * NY + 1);
    this.fill();
    this.rest = 0; this.calm = 0; this.still = false; this.hit = 0; this.won = false; this.t = 0;
    this.events = [];
    this.flow = 0;
    this.light();
  }

  fill() {
    seed = 7; this.shake = 1; this.age = 0;
    const pts = [], lv = this.lv;
    lv.sand.forEach((s, k) => {
      const xs = s.map(p => p[0]), ys = s.map(p => p[1]);
      let row = 0;
      const S = 2 * (R + RMIN) / 2 * .985;
      for (let y = Math.max(...ys) - R; y > Math.min(...ys) + R * .5; y -= S * .868, row++)
        for (let x = Math.min(...xs) + R * .9 + (row & 1) * S / 2; x < Math.max(...xs); x += S)
          if (inside(s, x, y) && at(this.f, x, y) > RMIN * .9) pts.push([x + (rnd() - .5) * .05, y + (rnd() - .5) * .05, k]);
    });
    const n = this.n = pts.length;
    for (const a of KEYS) this[a] = new Float64Array(n);
    this.dead = 0;
    this.cell = new Int32Array(n); this.far = new Float32Array(n); this.ord = new Int32Array(n);
    pts.forEach((p, i) => { this.x[i] = this.px[i] = p[0]; this.y[i] = this.py[i] = p[1]; this.r[i] = RMIN + (R - RMIN) * rnd(); });
    // Let it settle, then take grains out from under each pillar until it stands on its mark.
    for (let i = 0; i < 50; i++) this.step(true);
    for (let round = 0; round < 60; round++) {
      let busy = false;
      for (const b of this.bodies) {
        if (b.hang) continue;
        const over = b.y0 - b.y;
        if (over < .12) continue;
        busy = true;
        let k = Math.max(1, Math.round(over * b.w / (.86 * .86 * .88) * .8));
        const c = [];
        for (let i = 0; i < this.n; i++) if (Math.abs(this.x[i] - b.x) < b.w / 2 && this.y[i] > b.y + b.h) c.push(i);
        c.sort((p, q) => this.y[p] - this.y[q]);
        k = Math.min(k, 12, c.length);
        c.slice(0, k).sort((p, q) => q - p).forEach(i => this.drop(i));
      }
      if (!busy) break;
      for (let i = 0; i < 24; i++) this.step(true);
    }
    for (let i = 0; i < 40; i++) this.step(true);
    this.vx.fill(0); this.vy.fill(0);
    for (let i = 0; i < this.n; i++) this.tag[i] = this.y[i];
  }

  drop(i) {
    const l = --this.n;
    for (const a of KEYS) this[a][i] = this[a][l];
  }

  step(quiet) {
    if (!quiet) {
      this.t++;
      if (this.still) { this.light(); return; }
    }
    const x0 = quiet ? null : (this.sx ||= new Float64Array(this.x.length)), y0 = quiet ? null : (this.sy ||= new Float64Array(this.x.length));
    if (!quiet) { x0.set(this.x); y0.set(this.y); }
    const by = this.bodies.map(b => b.y);
    for (let s = 0; s < SUB; s++) this.sub();
    if (quiet) return;
    let mv = 0, fl = 0;
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - x0[i], dy = this.y[i] - y0[i], d = dx * dx + dy * dy;
      if (d > .0009) mv++;
      if (d > .01) fl++;
    }
    this.flow = fl;
    let bm = 0;
    this.bodies.forEach((b, i) => { bm = Math.max(bm, Math.abs(b.y - by[i])); });
    this.grind = bm;
    this.calm++; this.bodies.forEach(b => { if (!(Math.abs(b.y - b.ref) < .15)) { b.ref = b.y; this.calm = 0; } });   // a pillar that creeps is not at rest
    this.rest = mv < 5 && bm < .006 ? this.rest + 1 : 0;
    if (this.rest > 25 && !this.shake) { this.still = true; this.flow = this.grind = 0; this.vx.fill(0); this.vy.fill(0); this.bodies.forEach(b => b.vy = 0); }
    this.light();
  }

  sub() {
    const { x, y, px, py, vx, vy, n, cell, ord, head, f, bodies, r } = this;
    const shake = this.shake = Math.max(0, (this.shake ?? 1) - DT * .7), A = shake * 1.6;
    for (let i = 0; i < n; i++) {
      px[i] = x[i]; py[i] = y[i];
      vy[i] += G * DT;
      if (A) { vx[i] += (rnd() - .5) * A; vy[i] += (rnd() - .5) * A; }
      const v = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]), k = v > VMAX ? VMAX / v : 1;
      x[i] += vx[i] * k * DT; y[i] += vy[i] * k * DT;
    }
    for (const b of bodies) { b.py = b.y; if (!b.hang || b.loose) b.vy += G * DT; b.y += Math.max(-40, Math.min(40, b.vy)) * DT; }
    // Rows from the bottom up, so weight is carried in one sweep.
    head.fill(0);
    for (let i = 0; i < n; i++) {
      let a = (x[i] / CELL | 0) + 1, r = NY - 2 - ((y[i] - TOP) / CELL | 0);
      a = a < 1 ? 1 : a > NX - 2 ? NX - 2 : a; r = r < 1 ? 1 : r > NY - 2 ? NY - 2 : r;
      head[cell[i] = r * NX + a]++;
    }
    let sum = 0;
    for (let c = 0; c < head.length; c++) { sum += head[c]; head[c] = sum; }
    for (let i = n - 1; i >= 0; i--) ord[--head[cell[i]]] = i;
    const far = this.far, nb = bodies.length, B = this.edges ||= new Float64Array(64), Z = this.plugs ||= new Float64Array(64);
    for (let q = 0; q < nb; q++) { const b = bodies[q]; B[q * 2] = b.x - b.w / 2; B[q * 2 + 1] = b.x + b.w / 2; }
    let nz = 0;
    for (const s of this.seals) if (s.on) { Z[nz++] = s.x - s.w / 2; Z[nz++] = s.y - s.h / 2; Z[nz++] = s.x + s.w / 2; Z[nz++] = s.y + s.h / 2; }
    for (let it = 0; it < IT; it++) {
      for (let k = 0; k < n; k++) {
        const i = ord[k], c = cell[i];
        this.near(i, k + 1, head[c + 1]);
        this.near(i, head[c + 1], head[c + 2]);
        this.near(i, head[c + NX - 1], head[c + NX + 2]);
      }
      for (let i = 0; i < n; i++) {
        for (let q = 0; q < nb; q++) {
          const X = x[i], x0 = B[q * 2], x1 = B[q * 2 + 1];
          if (X > x0 - R && X < x1 + R) {
            const b = bodies[q], Y = y[i];
            if (Y > b.y - R && Y < b.y + b.h + R) this.box(i, x0, b.y, x1, b.y + b.h, b);
          }
        }
        for (let q = 0; q < nz; q += 4) if (y[i] > Z[q + 1] - R && y[i] < Z[q + 3] + R && x[i] > Z[q] - R && x[i] < Z[q + 2] + R) this.box(i, Z[q], Z[q + 1], Z[q + 2], Z[q + 3], null);
        if (it && far[i] > R + .6) continue;
        const d = at(f, x[i], y[i]);
        if (!it) far[i] = d;
        if (d < r[i]) {
          let gx = at(f, x[i] + .25, y[i]) - at(f, x[i] - .25, y[i]), gy = at(f, x[i], y[i] + .25) - at(f, x[i], y[i] - .25);
          const l = Math.sqrt(gx * gx + gy * gy) || 1;
          this.push(i, gx / l, gy / l, r[i] - d, 0);
        }
      }
      for (const b of bodies) { if (b.y < b.min) b.y = b.min; if (b.y > b.max) b.y = b.max; }
      for (const q of this.ropes) {
        if (!q.on) continue;
        const a = bodies[q.a], b = bodies[q.b], e = a.y + b.y - q.sum, w = a.im + b.im;
        a.y -= e * a.im / w; b.y -= e * b.im / w;
      }
    }
    // The longer ago the last seal broke, the firmer a pile holds, so it comes to rest.
    const firm = 8e-7 + 2.4e-6 * Math.max(0, Math.min(1, ((this.age = (this.age || 0) + 1) / SUB - 240) / 360));
    for (let i = 0; i < n; i++) {
      const dx = x[i] - px[i], dy = y[i] - py[i];
      if (dx * dx + dy * dy < firm) { x[i] = px[i]; y[i] = py[i]; vx[i] = vy[i] = 0; }
      else { vx[i] = dx / DT * .9995; vy[i] = dy / DT * .9995; }
    }
    for (const b of bodies) { const d = b.y - b.py; if (d * d < firm * .5) b.y = b.py; b.vy = (b.y - b.py) / DT * .995; }
  }

  near(i, a, z) {
    const { x, y, px, py, ord, r } = this;
    for (let k = a; k < z; k++) {
      const j = ord[k], dx = x[i] - x[j], dy = y[i] - y[j], q = dx * dx + dy * dy;
      if (q >= D * D || q < 1e-12) continue;
      const rr = r[i] + r[j];
      if (q >= rr * rr) continue;
      const l = Math.sqrt(q), p = (rr - l) * .5, nx = dx / l, ny = dy / l;
      x[i] += nx * p; y[i] += ny * p; x[j] -= nx * p; y[j] -= ny * p;
      const t = (x[i] - px[i] - x[j] + px[j]) * -ny + (y[i] - py[i] - y[j] + py[j]) * nx, m = MU * p * 2;
      const g = (t > m ? m : t < -m ? -m : t) * .5;
      x[i] += ny * g; y[i] -= nx * g; x[j] -= ny * g; y[j] += nx * g;
    }
  }

  push(i, nx, ny, d, vb) {
    const { x, y, px, py } = this;
    x[i] += nx * d; y[i] += ny * d;
    const t = (x[i] - px[i]) * -ny + (y[i] - py[i] - vb) * nx, m = MUW * d, g = t > m ? m : t < -m ? -m : t;
    x[i] += ny * g; y[i] -= nx * g;
  }

  box(i, x0, y0, x1, y1, b) {
    const X = this.x[i], Y = this.y[i], R = this.r[i];
    if (X <= x0 - R || X >= x1 + R || Y <= y0 - R || Y >= y1 + R) return;
    const cx = X < x0 ? x0 : X > x1 ? x1 : X, cy = Y < y0 ? y0 : Y > y1 ? y1 : Y;
    let nx = X - cx, ny = Y - cy, d = nx * nx + ny * ny;
    if (d > 0) {
      if (d >= R * R) return;
      d = Math.sqrt(d); nx /= d; ny /= d; d = R - d;
    } else {
      const l = X - x0, r = x1 - X, u = Y - y0, v = y1 - Y, m = Math.min(l, r, u, v);
      nx = m === l ? -1 : m === r ? 1 : 0; ny = nx ? 0 : m === u ? -1 : 1; d = m + R;
    }
    if (b && ny) {
      const wb = b.im * ny * ny, k = d / (1 + wb);
      b.y -= ny * k * wb / Math.abs(ny) * Math.abs(ny);
      this.push(i, nx, ny, k, b.y - b.py);
    } else this.push(i, nx, ny, d, 0);
  }

  // ---- light ----
  mirrorAt(m) {
    const b = m.on == null ? null : this.bodies[m.on];
    return b ? [b.x, b.y - 3.1] : [m.x, m.y];
  }

  light() {
    const c = this.count, w = W + 1;
    c.fill(0);
    for (let i = 0; i < this.n; i++) c[(this.y[i] - TOP | 0) * w + (this.x[i] | 0)]++;
    const ms = this.mirrors.map(m => {
      const [mx, my] = this.mirrorAt(m), s = Math.SQRT1_2 * m.len;
      // while turning, a passes from 1 to -1 through "upright"
      const h = Math.sqrt(1 - Math.min(1, m.a * m.a) * .5), q = m.a * Math.SQRT1_2;
      return { mx, my, ux: q, uy: -h, s: m.len, m };
    });
    const paths = [], goals = this.lv.goals, hits = goals.map(() => 0), heat = new Map();
    const solids = this.bodies.flatMap(b => { const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2; return b.win ? [[x0, b.y, x1, b.y + b.win - WIN], [x0, b.y + b.win + WIN, x1, b.y + b.h]] : [[x0, b.y, x1, b.y + b.h]]; });
    for (const sun of this.lv.suns) for (let r = 0; r < RAYS; r++) {
      const o = (r / (RAYS - 1) * 2 - 1) * BEAM;
      // rays still to follow; crystal adds one
      const todo = [{ x: sun.x - (sun.dy ?? 1) * -o, y: sun.y + (sun.dx || 0) * -o, dx: sun.dx || 0, dy: sun.dy ?? 1, pw: 1, last: null, left: 12 }];
      while (todo.length) {
        let { x, y, dx, dy, pw, last, left } = todo.pop();
        const path = [[x, y, pw]];
        for (; left > 0; left--) {
          let best = 1e9, what = null, ref = null;
          for (const m of ms) {
            if (m.m === last) continue;
            const den = dx * m.uy - dy * m.ux;
            if (Math.abs(den) < 1e-6) continue;
            const ex = m.mx - x, ey = m.my - y, t = (ex * m.uy - ey * m.ux) / den, u = (ex * dy - ey * dx) / den;
            if (t > 1e-4 && t < best && Math.abs(u) <= m.s) { best = t; what = 'm'; ref = m; }
          }
          const slab = (x0, y0, x1, y1, k, o2) => {
            let a = 0, z = 1e9;
            if (Math.abs(dx) < 1e-9) { if (x < x0 || x > x1) return; } else { const p = (x0 - x) / dx, q = (x1 - x) / dx; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); }
            if (Math.abs(dy) < 1e-9) { if (y < y0 || y > y1) return; } else { const p = (y0 - y) / dy, q = (y1 - y) / dy; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); }
            if (a <= z && a > 0 && a < best) { best = a; what = k; ref = o2; }
          };
          for (const b of solids) slab(b[0], b[1], b[2], b[3], 'b', b);
          for (const s of this.seals) if (s.on) slab(s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2, 's', s);
          goals.forEach((g, i) => { const gx = g.x - x, gy = g.y - y, tg = gx * dx + gy * dy, off = Math.abs(gx * dy - gy * dx);
            if (tg > 0 && off < g.r) { const t = tg - Math.sqrt(g.r * g.r - off * off); if (t > 0 && t < best) { best = t; what = 'g'; ref = i; } } });
          // walls and sand
          let t = 0, stop = false;
          while (t < best) {
            const qx = x + dx * t, qy = y + dy * t;
            if (qx < 0 || qx > W || qy > H) { stop = true; break; }
            const d = qy < TOP + .5 ? 1 : at(this.f, qx, qy);
            if (d < .04) { stop = true; break; }
            const cc = qy > TOP ? c[(qy - TOP | 0) * w + (qx | 0)] : 0, st = Math.min(d, .5);
            if (cc) { pw *= 1 - Math.min(.9, cc * .55) * st; if (pw < .12) { stop = true; break; } }
            t += Math.max(.06, st);
          }
          if (Math.abs(dx) > .5) for (const q of this.ropes) if (q.on && q.dry) for (const e of [-STRAND, STRAND]) {   // flax on the hanging side, chain on the other
            const b = this.bodies[q.a].hang ? this.bodies[q.a] : this.bodies[q.b], tr = (b.x + e - x) / dx, yr = y + dy * tr;
            if (tr > 0 && tr < (stop ? t : best) && yr > TOP && yr < b.y) { heat.set(q, (heat.get(q) || 0) + pw / 2); q.at = [b.x + e, yr]; }
          }
          if (stop) { path.push([x + dx * t, y + dy * t, pw]); break; }
          x += dx * best; y += dy * best;
          path.push([x, y, pw]);
          if (what === 'm') {
            last = ref.m; pw *= .97;
            if (last.glass) todo.push({ x, y, dx, dy, pw, last, left: left - 1 });
            const nx = -ref.uy, ny = ref.ux, k = 2 * (dx * nx + dy * ny);
            dx -= k * nx; dy -= k * ny;
            continue;
          }
          if (what === 'g') hits[ref] += pw;
          if (what === 's' && ref.wax) heat.set(ref, (heat.get(ref) || 0) + pw);
          break;
        }
        paths.push(path);
      }
    }
    this.paths = paths;
    const calm = this.still || this.calm > 30;
    for (const s of this.seals) if (s.on && s.wax) {
      const h = heat.get(s) || 0;
      s.heat = h > 2.6 ? s.heat + (calm ? 1 / 84 : 0) : Math.max(0, s.heat - 1 / 60);   // only from a mirror at rest
      if (s.heat >= 1) this.open(s);
    }
    for (const q of this.ropes) if (q.on && q.dry) {
      q.heat = (heat.get(q) || 0) > 2.6 ? q.heat + (calm ? 1 / 84 : 0) : Math.max(0, q.heat - 1 / 60);
      if (q.heat >= 1) this.cut(q);
    }
    this.lits = hits.map(h => h / RAYS); this.lit = Math.min(...this.lits);
    this.hit = this.lit > .5 ? this.hit + calm : Math.max(0, this.hit - 2);
    if (this.hit > 60 && !this.won) { this.won = true; this.events.push({ kind: 'won' }); }
  }

  open(s) {
    if (!s.on) return;
    s.on = false; this.still = false; this.rest = 0; this.shake = 1; this.age = 0; seed = 11 + s.id;
    this.events.push({ kind: s.wax ? 'melt' : 'break', s });
  }

  cut(q) {
    q.on = false; this.still = false; this.rest = 0; this.age = 0;
    for (const i of [q.a, q.b]) if (this.bodies[i].hang) this.bodies[i].loose = true;
    this.events.push({ kind: 'burn', q });
  }

  turn(m) { m.dir = -m.dir; m.a = m.dir; this.events.push({ kind: 'turn', m }); }

  save() {
    const n = this.n;
    return {
      n, x: this.x.slice(0, n), y: this.y.slice(0, n), vx: this.vx.slice(0, n), vy: this.vy.slice(0, n), tag: this.tag.slice(0, n), r: this.r.slice(0, n), shake: this.shake, age: this.age,
      b: this.bodies.map(b => [b.y, b.vy]), s: this.seals.map(s => [s.on, s.heat]), m: this.mirrors.map(m => m.dir), q: this.ropes.map(q => [q.on, q.heat]), still: this.still, rest: this.rest,
    };
  }

  // Where the tomb stands, to tell positions apart: [seals and dry ropes, mirrors, marks each pillar sank and marks of sand near each room]
  place() {
    const { x, y, n, bodies: B } = this, rooms = this.lv.rooms || [], held = rooms.map(() => 0), one = B[0].w * MARK / .8;
    for (let i = 0; i < n; i++) {
      if (B.some(b => Math.abs(x[i] - b.x) < b.w / 2 && y[i] > b.y && y[i] < b.floor)) continue;
      let k = 0, best = 1e9; rooms.forEach((r, j) => { const d = (x[i] - r.at[0]) ** 2 + (y[i] - r.at[1]) ** 2; if (d < best) { best = d; k = j; } });
      held[k]++;
    }
    return [this.seals.map(s => +s.on).join('') + this.ropes.filter(q => q.dry).map(q => +q.on).join(''), this.mirrors.map(m => m.dir > 0 ? 'a' : 'b').join(''), [...B.map(b => (b.y - b.y0) / MARK), ...held.map(h => h / one)].map(v => +v.toFixed(1))];
  }

  load(o) {
    this.n = o.n;
    for (const a of ['x', 'y', 'vx', 'vy', 'tag', 'r']) this[a].set(o[a]);
    this.shake = o.shake; this.age = o.age;
    this.px.set(this.x); this.py.set(this.y);
    o.b.forEach(([y, v], i) => { this.bodies[i].y = this.bodies[i].py = y; this.bodies[i].vy = v; });
    o.s.forEach(([on, h], i) => { this.seals[i].on = on; this.seals[i].heat = h; });
    o.m.forEach((d, i) => { this.mirrors[i].dir = this.mirrors[i].a = d; });
    this.bodies.forEach(b => { b.loose = false; });
    o.q.forEach(([on, h], i) => { const q = this.ropes[i]; q.on = on; q.heat = h; if (!on) for (const j of [q.a, q.b]) if (this.bodies[j].hang) this.bodies[j].loose = true; });
    this.still = o.still; this.rest = o.rest; this.hit = 0; this.won = false; this.flow = 0; this.grind = 0; this.calm = 0;
    this.light();
  }
}
