// Renderer. Rock, rooms and desert are baked once per tomb; sand, bodies and light are drawn every frame.
import * as S from './shaders.js';
import { W, H, TOP, BEAM, RAYS, WIN, STRAND } from './sim.js';
import { atlas, grains, walls } from './art.js';

const LW = 150, LH = 183, DW = 400, DH = 488;
export const SKIES = {
  //            zenith          horizon          sun colour       haze             dune lit         dune shade       sun dir        key              ambient
  dawn:      [[.36, .42, .62], [.98, .68, .56], [1.0, .62, .42], [.86, .62, .60], [.96, .66, .48], [.44, .30, .42], [-.80, .30, .35], [.95, .66, .52], [.060, .050, .085]],
  morning:   [[.30, .52, .72], [.93, .84, .70], [1.0, .80, .56], [.84, .78, .70], [.96, .76, .50], [.56, .38, .36], [-.70, .42, .20], [1.0, .80, .60], [.060, .058, .085]],
  noon:      [[.22, .50, .70], [.86, .86, .76], [1.0, .90, .70], [.86, .82, .72], [.97, .82, .58], [.64, .44, .34], [-.50, .55, .10], [1.05, .90, .70], [.062, .060, .080]],
  afternoon: [[.30, .50, .64], [.97, .80, .54], [1.0, .74, .42], [.90, .72, .52], [.97, .72, .40], [.56, .32, .28], [.72, .36, .15], [1.05, .78, .50], [.062, .052, .078]],
  dusk:      [[.26, .22, .44], [.95, .46, .34], [1.0, .48, .28], [.70, .40, .44], [.88, .46, .34], [.32, .20, .34], [.82, .22, .30], [.92, .56, .46], [.058, .046, .090]],
  moon:      [[.05, .08, .17], [.20, .27, .40], [.50, .66, .95], [.17, .23, .35], [.42, .50, .64], [.08, .11, .20], [-.60, .50, .20], [.46, .54, .74], [.030, .038, .070]],
};

export class Gfx {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.c = canvas; this.scale = 1; this.glow = 0; this.awake = 0; this.fade = 1;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    const P = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p.h = [...(p.h || []), h]; }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((p.h.map(h => gl.getShaderInfoLog(h)).join('\n') || gl.getProgramInfoLog(p)));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = [gl.getUniformLocation(p, a.name), a.type]; }
      return { p, u };
    };
    this.p = { bake: P(S.FULL, S.BAKE), grain: P(S.GRAIN_V, S.GRAIN_F), dens: P(S.GRAIN_V, S.DENS_F), body: P(S.BODY_V, S.BODY_F), ray: P(S.RAY_V, S.RAY_F), spot: P(S.RAY_V, S.SPOT_F), block: P(S.RAY_V, S.HEADBLOCK), spread: P(S.FULL, S.SPREAD_F), comp: P(S.FULL, S.COMP), down: P(S.FULL, S.DOWN), up: P(S.FULL, S.UP), final: P(S.FULL, S.FINAL) };
    const A = this.at = atlas(), g = grains();
    this.tAtlas = this.tex(A.w, A.h, gl.SRGB8_ALPHA8 && gl.RGBA8, A.col); this.tAtlasN = this.tex(A.w, A.h, gl.RGBA8, A.nrm);
    this.tGrain = this.tex(g.n, g.n, gl.RGBA8, g.data, gl.REPEAT);
    this.empty = gl.createVertexArray();
    this.vb = {};
    const F = this.hdr ? gl.RGBA16F : gl.RGBA8;
    this.F = F;
    this.dens = this.target(DW, DH, [this.hdr ? gl.RGBA16F : gl.RGBA8]);
    this.L = [this.target(LW, LH, [F]), this.target(LW, LH, [F])]; this.src = this.target(LW, LH, [F]); this.block = this.target(LW, LH, [gl.RGBA8]);
  }
  tex(w, h, f, data, wrap, pre) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre);
    const [fmt, ty] = f === gl.RGBA16F ? [gl.RGBA, gl.HALF_FLOAT] : f === gl.R16F ? [gl.RED, gl.FLOAT] : [gl.RGBA, gl.UNSIGNED_BYTE];
    if (data && data.getContext) gl.texImage2D(gl.TEXTURE_2D, 0, f, fmt, ty, data); else gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, fmt, ty, data || null);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap || gl.CLAMP_TO_EDGE);
    return t;
  }
  target(w, h, fs, depth) {
    const gl = this.gl, t = fs.map(f => this.tex(w, h, f)), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0));
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    let rb = null; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { fb, t, w, h, rb };
  }
  free(o) { if (!o) return; const gl = this.gl; o.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(o.fb); if (o.rb) gl.deleteRenderbuffer(o.rb); }
  use(p, to, un = {}) {
    const gl = this.gl; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : this.w, to ? to.h : this.h);
    let unit = 0;
    for (const k in un) {
      const q = p.u[k]; if (!q) continue; const [l, t] = q, v = un[k];
      if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
      else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v);
    }
  }
  full() { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  buffer(name, data, layout) {
    const gl = this.gl; let b = this.vb[name];
    if (!b) { b = this.vb[name] = { v: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(b.v); gl.bindBuffer(gl.ARRAY_BUFFER, b.b); const st = layout.reduce((a, c) => a + c, 0) * 4; let o = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); }
    gl.bindVertexArray(b.v); gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  }

  // Fit the tomb: all 100 units across, or its full depth, whichever is tighter. pad: css px kept free
  size(cssW, cssH, dpr, lv, pad = { t: 0, b: 0 }) {
    const gl = this.gl, k = Math.max(1.4, Math.min(dpr, 2)) * this.scale, w = Math.round(cssW * k), h = Math.round(cssH * k);
    const sky = cssW < cssH * .8 ? 24 : 21, s = Math.min(cssW / 101, (cssH - pad.b) / (lv.depth + sky));
    this.css = s; this.ox = 50 - cssW / 2 / s; this.oy = Math.min(-sky, (lv.depth) - (cssH - pad.b) / s);
    if (this.oy < -sky) this.oy = -sky - ((-sky - this.oy) * .62);
    this.cam = [this.ox, this.oy, 1 / (s * k)]; this.view = [this.ox, this.oy, s * k / w, s * k / h];
    if (w !== this.w || h !== this.h) {
      this.w = this.c.width = w; this.h = this.c.height = h;
      for (const n of ['base', 'sand', 'body', 'comp', 'ray']) this.free(this[n]);
      (this.mips || []).forEach(m => this.free(m));
      this.base = this.target(w, h, [gl.RGBA8, gl.RGBA8]); this.sand = this.target(w, h, [gl.RGBA8, gl.RGBA8], true); this.body = this.target(w, h, [gl.RGBA8, gl.RGBA8, gl.RGBA8], true);
      this.comp = this.target(w, h, [this.F]); this.ray = this.target(w >> 1, h >> 1, [this.F]);
      this.mips = []; for (let i = 1; i < 7; i++) this.mips.push(this.target(Math.max(2, w >> i), Math.max(2, h >> i), [this.F]));
      for (const t of [...this.base.t, ...this.sand.t, ...this.body.t]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    }
  }
  toWorld(x, y) { return [x / this.css + this.ox, y / this.css + this.oy]; }
  toCss(x, y) { return [(x - this.ox) * this.css, (y - this.oy) * this.css]; }

  level(sim, seed) {
    const gl = this.gl, { f, w, h } = sim.F;
    for (const t of [this.tSdf, this.tBack, this.tFront]) if (t) gl.deleteTexture(t);
    this.tSdf = this.tex(w, h, gl.R16F, f);
    const a = walls(sim.lv); this.tBack = this.tex(0, 0, gl.RGBA8, a.back, 0, true); this.tFront = this.tex(0, 0, gl.RGBA8, a.front, 0, true);
    this.lv = sim.lv; this.seed = seed; this.lits = []; this.sky = SKIES[sim.lv.sky]; this.awake = 0;
    for (const l of [...this.L, this.block, this.src]) { gl.bindFramebuffer(gl.FRAMEBUFFER, l.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    this.warm = 40;
  }
  dawn() { this.sky = SKIES.dawn; this.fade = .25; this.bake(); }
  bake() {
    const s = this.sky, lv = this.lv, sh = new Float32Array(12); lv.shafts.slice(0, 3).forEach((q, i) => sh.set([q.x, 0, 0, lv.suns.some(u => Math.abs(u.x - q.x) < 1) ? 1 : 0], i * 4));
    const open = [...lv.shafts].sort((a, b) => lv.suns.some(u => u.x === b.x) - lv.suns.some(u => u.x === a.x)); open.slice(0, 3).forEach((q, i) => sh.set([q.x, 0, 0, lv.suns.some(u => u.x === q.x) ? 1 : 0], i * 4));
    const n = open.filter(q => lv.suns.some(u => u.x === q.x)).length, l = Math.hypot(...s[6]);
    this.use(this.p.bake, this.base, { uSdf: this.tSdf, uBack: this.tBack, uFront: this.tFront, uCam: this.cam, uH: this.h, uShaft: sh, uShafts: n, uZen: s[0], uHor: s[1], uSunC: s[2], uHaze: s[3], uDuneL: s[4], uDuneD: s[5], uSunDir: s[6].map(v => v / l), uNight: lv.sky === 'moon' ? 1 : 0, uSeed: this.seed, uDepth: lv.depth });
    this.gl.disable(this.gl.BLEND); this.gl.disable(this.gl.DEPTH_TEST); this.full();
  }

  // ---- pieces ----
  pieces(sim, t) {
    const o = [], U = this.at.uv, D = S.DEEP;
    const vert = (p, u, m) => o.push(p[0], p[1], p[2], u[0], u[1], ...m), quad = (P, T, m) => { for (const i of [0, 1, 2, 0, 2, 3]) vert(P[i], T[i], m); };
    const card = (x0, y0, x1, y1, z, [a, b, w, h], m) => quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[a, b], [a + w, b], [a + w, b + h], [a, b + h]], m);
    const unit = [[0, 0], [1, 0], [1, 1], [0, 1]], disc = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const b of sim.bodies) {
      const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, u = U['pillar' + (b.id & 1)], z0 = .35;
      const face = (from, to, z, m = [0, 0, 0, 0]) => card(x0, b.y + from, x1, b.y + to, z, [u[0], u[1] + u[3] * from / 40, u[2], u[3] * (to - from) / 40], m);
      if (b.win) {   // a slot right through, with the back of the stone still standing
        const a = b.win - WIN, c = b.win + WIN, back = 6.4;
        face(0, a, z0); face(c, b.h, z0); face(a - 1, c + 1, back);
        quad([[x0, b.y + c, z0], [x1, b.y + c, z0], [x1, b.y + c, back], [x0, b.y + c, back]], unit, [1, 0, 0, 0]);
        for (const [y, e] of [[a, -1], [c, 1]]) { card(x0, b.y + y, x1, b.y + y + e * .5, .3, [0, 0, 1, 1], [8, 1, 0, 0]); card(x0, b.y + y + e * .5, x1, b.y + y + e * 1.5, .3, [0, 0, 1, 1], [8, 0, 0, 0]); }
      } else face(0, b.h, z0);
      quad([[x0, b.y, z0], [x1, b.y, z0], [x1, b.y, D - .6], [x0, b.y, D - .6]], unit, [1, 0, 0, 0]);
    }
    const heat = new Map();
    for (const p of sim.paths) for (let i = 1; i < p.length - 1; i++) { const k = p[i][0].toFixed(0) + p[i][1].toFixed(0); heat.set(k, 1); }
    for (const m of sim.mirrors) {
      const [x, y] = sim.mirrorAt(m), l = m.len, h = Math.sqrt(1 - Math.min(1, m.a * m.a) * .5), q = m.a * Math.SQRT1_2, zc = S.MID, r = 2.7;
      const lit = sim.paths.some(p => p.some((c, i) => i && i < p.length - 1 && Math.hypot(c[0] - x, c[1] - y) < l)) ? 1 : 0;
      m.lit = (m.lit || 0) + (lit - (m.lit || 0)) * .15;
      const at = (u, z) => [x + q * u, y - h * u, zc + z];
      // fork that holds it, then the disc, seen from a little above
      const fy = m.on == null ? y + 3.4 : y + 3.1;
      if (m.on != null || m.turn) { quad([[x - 1.5, fy, zc], [x + 1.5, fy, zc], [x + .28, y + .2, zc], [x - .28, y + .2, zc]], [[-1, 0], [1, 0], [.4, 1], [-.4, 1]], [6, 0, 0, 0]); if (m.turn) { quad([[x - 3, fy - 1, zc - .5], [x + 3, fy - 1, zc - .5], [x + 3.3, fy, zc - .5], [x - 3.3, fy, zc - .5]], [[-1, 0], [1, 0], [1, 1], [-1, 1]], [6, 1, m.a * 3, 0]); quad([[x - 3, fy - 1, zc - .5], [x + 3, fy - 1, zc - .5], [x + 3, fy - 1, zc + 2.5], [x - 3, fy - 1, zc + 2.5]], [[-1, 0], [1, 0], [1, 1], [-1, 1]], [6, 2, 0, 0]); } }
      else quad([[x - .3, y - 2.6, zc + .2], [x + .3, y - 2.6, zc + .2], [x + .3, y, zc + .2], [x - .3, y, zc + .2]], [[-1, 0], [1, 0], [1, 1], [-1, 1]], [6, 0, 0, 0]);
      quad([at(-l, -r), at(l, -r), at(l, r), at(-l, r)], disc, m.glass ? [10, q, h, m.lit] : [2, -h * Math.sign(q || 1) * .6, -Math.abs(q) * .7, m.lit * .55]);
      quad([at(-l - .1, -r + .35), at(l + .1, -r + .35), at(l + .1, r + .35), at(-l - .1, r + .35)].map(p => [p[0], p[1] + .22, p[2] + .02]), disc, [2, 0, .5, 0]);
    }
    for (const s of sim.seals) {
      const k = s.on ? s.heat : (s.gone = Math.min(1, (s.gone ?? s.heat) + .05)); if (!s.on && (!s.wax || k >= 1)) { continue; }
      if (s.on) s.gone = undefined;
      const u = U[s.wax ? 'wax' : 'clay'], x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, y0 = s.y - s.h / 2, y1 = s.y + s.h / 2, asp = s.w / s.h, tw = asp < 1 ? asp : 1, th = asp < 1 ? 1 : 1 / asp;
      card(x0, y0, x1, y1, .1, [u[0] + u[2] * (.5 - tw / 2), u[1] + u[3] * (.5 - th / 2), u[2] * tw, u[3] * th], s.wax ? [7, k * .9, 0, 0] : [0, 0, 0, 0]);
      if (!s.wax || k < .5) quad([[x0, y0, .1], [x1, y0, .1], [x1, y0, 5], [x0, y0, 5]], [[u[0], u[1]], [u[0] + u[2] * tw, u[1]], [u[0] + u[2] * tw, u[1] + u[3] * .3], [u[0], u[1] + u[3] * .3]], [0, 0, 0, 0]);
    }
    sim.lv.goals.forEach((g, i) => {
      const f = U.falcon, fl = g.face > 0, own = (this.lits ||= [])[i] = (this.lits[i] || 0) + ((sim.lits[i] > .5 ? .55 : 0) - (this.lits[i] || 0)) * .08;
      card(fl ? g.x + 8 : g.x - 8, g.y - 4.6, fl ? g.x - 8 : g.x + 8, g.y + 15.4, S.MID, f, [0, 1 + Math.max(own, this.glow), g.x, g.y]);
    });
    // ropes: up from the shoulders of a pillar, over a beam above ground, down to the other
    for (const r of sim.ropes) {
      const a = sim.bodies[r.a], b = sim.bodies[r.b], top = -7.2, S4 = STRAND;
      r.gone = r.on ? 0 : Math.min(1, (r.gone || 0) + .008);
      const line = (x, y0, y1, ph, kind, heat = 0) => { const w = kind === 9 ? .62 : .42; quad([[x - w, y0, 1], [x + w, y0, 1], [x + w, y1, 1], [x - w, y1, 1]], [[y0 + ph, -1], [y0 + ph, 1], [y1 + ph, 1], [y1 + ph, -1]], [kind, r.dry ? 1 : 0, heat, r.at ? r.at[1] : 0]); };
      for (const p of [a, b]) for (const e of [-S4, S4]) {
        if (!r.dry || !p.hang) line(p.x + e, top, p.y + .4, -p.y, r.dry ? 9 : 3);
        else if (r.on) line(p.x + e, top, p.y + .4, -p.y, 3, r.heat);
        else { line(p.x + e, top, r.at[1] - .6 - (e > 0 ? .9 : 0), 0, 3, 1 - r.gone); line(p.x + e, p.y - 1.6 + (e > 0 ? .5 : 0), p.y + .4, 0, 3, 0); }
      }
      const x0 = Math.min(a.x, b.x) - S4, x1 = Math.max(a.x, b.x) + S4, ph = a.y * (a.x < b.x ? 1 : -1);
      quad([[x0, top - 1.2, 1.1], [x1, top - 1.2, 1.1], [x1, top - .4, 1.1], [x0, top - .4, 1.1]], [[x0 + ph, -1], [x1 + ph, -1], [x1 + ph, 1], [x0 + ph, 1]], [3, r.dry ? 1 : 0, 0, 0]);
      for (const x of [a.x, b.x]) for (const e of [-7.2, 7.2]) quad([[x + e - .6, top + .2, 1.4], [x + e + .6, top + .2, 1.4], [x + e + .8, .2, 1.4], [x + e - .8, .2, 1.4]], [[0, 0], [1.2, 0], [1.2, 1], [0, 1]], [4, 0, 0, 0]);
      for (const x of [a.x, b.x]) quad([[x - 8.6, top - .1, 1.3], [x + 8.6, top - .1, 1.3], [x + 8.6, top + 1, 1.3], [x - 8.6, top + 1, 1.3]], [[0, 0], [0, 2], [1, 2], [1, 0]], [4, -.4, 0, 0]);
      for (const x of [a.x - S4, a.x + S4, b.x - S4, b.x + S4]) quad([[x - 1.15, top - 1.25, .8], [x + 1.15, top - 1.25, .8], [x + 1.15, top + 1.05, .8], [x - 1.15, top + 1.05, .8]], disc, [5, ((ph / 7) % 1 + 1) % 1, 0, 0]);
    }
    for (const p of sim.shards || []) { const k = p.r * (1 - p.t * .7), u = U.clay, c = Math.cos(p.a) * k, d = Math.sin(p.a) * k, m = (p.r * 7 % 1) * .7; quad([[p.x - c, p.y - d, .05], [p.x + d, p.y - c * .7, .05], [p.x + c * .9, p.y + d, .05], [p.x - d * .8, p.y + c, .05]], [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [u[0] + u[2] * (m + a * .2), u[1] + u[3] * (m + b * .2)]), [0, 0, 0, 0]); }
    return new Float32Array(o);
  }

  frame(sim, t, hot) {
    const gl = this.gl, P = this.p, s = this.sky, lv = this.lv, night = lv.sky === 'moon' ? 1 : 0;
    // sand
    const n = sim.n, a = this.arr && this.arr.length >= n * 6 ? this.arr : (this.arr = new Float32Array(n * 6 + 600));
    for (let i = 0, k = 0; i < n; i++) { a[k++] = sim.x[i]; a[k++] = sim.y[i]; a[k++] = sim.tag[i]; a[k++] = sim.r[i]; a[k++] = sim.x[i] * 1.9 + sim.r[i] * 70; a[k++] = Math.min(1, Math.hypot(sim.vx[i], sim.vy[i]) / 26); }
    this.buffer('sand', a.subarray(0, n * 6), [2, 4]);
    const wv = [0, TOP, 1 / W, 1 / (H - TOP)];   // whole world, with y up in the texture = down in the world
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const flip = [0, TOP + (H - TOP), 1 / W, -1 / (H - TOP)];
    this.use(P.dens, this.dens, { uView: flip, uPx: DW / W, uBig: 1.55 }); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, n);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    this.use(P.grain, this.sand, { uView: this.view, uPx: 1 / this.cam[2], uBig: 1, uGrain: this.tGrain }); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, n);
    // bodies
    const q = this.pieces(sim, t);
    this.buffer('body', q, [3, 2, 4]);
    this.use(P.body, this.body, { uView: this.view, uAtlas: this.tAtlas, uAtlasN: this.tAtlasN, uTime: t }); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, q.length / 9);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    // light: ribbons on screen, splashes and blockers in the grid
    const r = [], sp = [], bl = [], box = (o, x0, y0, x1, y1, e) => { for (const [x, y, u, v] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x1, y1, 1, 1], [x0, y0, -1, -1], [x1, y1, 1, 1], [x0, y1, -1, 1]]) o.push(x, y, e ?? u, v); };
    const wd = BEAM * 2 / (RAYS - 1) * 1.9;
    for (const p of sim.paths) {
      for (let i = 0; i + 1 < p.length; i++) {
        const [x, y] = p[i], [u, v, w1] = p[i + 1], w0 = p[i][2], l = Math.hypot(u - x, v - y) || 1, nx = -(v - y) / l * wd, ny = (u - x) / l * wd;
        const c = [[x + nx, y + ny, 1, w0], [x - nx, y - ny, -1, w0], [u - nx, v - ny, -1, w1], [u + nx, v + ny, 1, w1]]; for (const j of [0, 1, 2, 0, 2, 3]) r.push(...c[j]);
        if (i + 2 < p.length) box(sp, u - 1.6, v - 1.6, u + 1.6, v + 1.6);
      }
      const e = p[p.length - 1]; if (e[1] > .5) { box(sp, e[0] - 3, e[1] - 3, e[0] + 3, e[1] + 3); if (e[2] > .3) box(sp, e[0] - 2, e[1] - 2, e[0] + 2, e[1] + 2); }
    }
    if (this.awake > .01) for (const g of lv.goals) for (let i = 0; i < 2; i++) { const k = 6 + i * 4; box(sp, g.x - k, g.y - k, g.x + k, g.y + k); }
    const sun = s[2].map((v, i) => Math.pow(v, night ? 1 : 1.5) * (night ? 1.5 : 1.55) * (1 + i * -.02));
    gl.clearColor(0, 0, 0, 0);
    this.buffer('ray', new Float32Array(r), [2, 2]);
    this.use(P.ray, this.ray, { uView: this.view, uFlat: 1, uSun: sun.map(v => v * .42) }); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, r.length / 4);
    this.use(P.ray, this.src, { uView: flip, uFlat: 0, uSun: sun.map(v => v * .012) }); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, r.length / 4);
    this.buffer('spot', new Float32Array(sp), [2, 2]);
    this.use(P.spot, this.src, { uView: flip, uFlat: 0, uSun: sun.map(v => v * (.075 + .012 * this.awake)) }); gl.drawArrays(gl.TRIANGLES, 0, sp.length / 4);
    for (const b of sim.bodies) for (const [u, v] of b.win ? [[.6, b.win - WIN], [b.win + WIN, b.h]] : [[.6, b.h]]) box(bl, b.x - b.w / 2, b.y + u, b.x + b.w / 2, b.y + v, 1);
    for (const b of sim.seals) if (b.on) box(bl, b.x - b.w / 2, b.y - b.h / 2, b.x + b.w / 2, b.y + b.h / 2, 1);
    gl.disable(gl.BLEND);
    this.buffer('block', new Float32Array(bl), [2, 2]);
    this.use(P.block, this.block, { uView: flip, uFlat: 0 }); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, bl.length / 4);
    const skyL = s[1].map((v, i) => (v * .5 + s[0][i] * .5) * (night ? .5 : .55)), it = this.warm > 0 ? (this.warm--, 26) : 10;
    for (let i = 0; i < it; i++) { this.use(P.spread, this.L[1], { uL: this.L[0].t[0], uSrc: this.src.t[0], uSdf: this.tSdf, uDens: this.dens.t[0], uBlock: this.block.t[0], uSkyL: skyL }); this.full(); this.L.reverse(); }
    // put together
    this.use(P.comp, this.comp, { uB0: this.base.t[0], uB1: this.base.t[1], uS0: this.sand.t[0], uS1: this.sand.t[1], uG0: this.body.t[0], uG1: this.body.t[1], uG2: this.body.t[2], uDens: this.dens.t[0], uL: this.L[0].t[0], uRay: this.ray.t[0], uCam: this.cam, uH: this.h, uTime: t, uAwake: this.awake, uNight: night, uDepth: lv.depth, uRes: [this.w, this.h], uKey: s[7].map(v => v * (night ? .9 : 1.05)), uAmb: s[8], uSun: s[2], uHot: hot || [0, 0, 0, 0], uFade: [this.fade, 0, 0, 0] });
    this.full();
    let from = this.comp;
    this.mips.forEach((m, i) => { this.use(P.down, m, { uT: from.t[0], uRes: [m.w, m.h], uCutoff: i ? 0 : .85 }); this.full(); from = m; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.mips.length - 1; i > 0; i--) { const m = this.mips[i - 1]; this.use(P.up, m, { uT: this.mips[i].t[0], uRes: [m.w, m.h] }); this.full(); }
    gl.disable(gl.BLEND);
    this.use(P.final, null, { uT: this.comp.t[0], uBloom: this.mips[0].t[0], uRes: [this.w, this.h], uTime: t, uNight: night }); this.full();
  }
}
