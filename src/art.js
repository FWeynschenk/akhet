// Everything drawn or carved by hand: pillar inscriptions, the falcon, seals, wall paintings.
// Each piece is painted twice, once as colour and once as height, and the heights become normals.
import { W, H, TOP, MARK } from './sim.js';
import { stop } from './plan.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let s0 = 5;
export const rnd = () => (s0 = s0 * 16807 % 2147483647) / 2147483647;
export const PIG = { blue: '#1f4f8f', sky: '#3f8fa8', red: '#a63a22', gold: '#d9a02e', green: '#3d7a57', white: '#efe3c8', black: '#1c1614' };
const G = '"Akhet Glyphs"';

// height canvas (white = high) to normal map; blue keeps the height
export function normals(c, k = 2) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4);
  const at = (x, y) => d[((y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(nx, ny, 1);
    o[i] = nx / l * 127 + 128; o[i + 1] = ny / l * 127 + 128; o[i + 2] = at(x, y) * 255; o[i + 3] = d[i + 3];
  }
  return o;
}
function speckle(g, w, h, n, a, dark = 1) {
  for (let i = 0; i < n; i++) { const v = rnd() * 255 * dark | 0; g.fillStyle = `rgba(${v},${v},${v},${a * rnd()})`; const r = .5 + rnd() * rnd() * 5; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * (.4 + rnd()), rnd() * 3, 0, 7); g.fill(); }
}

const COLS = [
  '\u{131F3}\u{132F9}\u{13216}\u{13153}\u{1320C}\u{133CF}\u{13143}\u{1339F}\u{131CB}\u{132B5}\u{1308B}\u{13193}\u{131F6}\u{1309D}\u{132BD}\u{13079}',
  '\u{13080}\u{131A3}\u{1339F}\u{132A8}\u{13171}\u{13209}\u{131FC}\u{130ED}\u{133CF}\u{1339B}\u{131B8}\u{13296}\u{13300}\u{1313F}\u{13191}\u{132AA}',
];
// 16 x 40 px per unit, 11.2 x 40 units
function pillar(v) {
  const S = 20, w = 11.2 * S | 0, h = 40 * S, a = cv(w, h), b = cv(w, h), c = a.getContext('2d'), z = b.getContext('2d');
  const lime = v ? ['#cdb68f', '#c4a87e'] : ['#d8c7a4', '#cfb98f'];
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, lime[0]); g.addColorStop(1, lime[1]);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  z.fillStyle = '#b4b4b4'; z.fillRect(0, 0, w, h);
  speckle(c, w, h, 2600, .1); speckle(z, w, h, 900, .16, .8);
  // rounded arris
  for (let i = 0; i < 7; i++) { z.strokeStyle = `rgba(40,40,40,${.28})`; z.lineWidth = (7 - i) * 1.6; z.strokeRect(0, 0, w, h); }
  // head of the pillar: painted bands and a frieze
  const band = (y, hh, col) => { c.globalAlpha = .82; c.fillStyle = col; c.fillRect(0, y, w, hh); c.globalAlpha = 1; z.fillStyle = 'rgba(30,30,30,.55)'; z.fillRect(0, y - 2, w, 2.5); z.fillRect(0, y + hh - 1, w, 2.5); };
  band(6, 12, PIG.red); band(20, 26, PIG.blue); band(48, 12, PIG.gold); band(64, 6, PIG.red);
  for (let i = 0; i < 9; i++) { const x = (i + .5) * w / 9; c.fillStyle = PIG.gold; star(c, x, 33, 8); z.fillStyle = 'rgba(230,230,230,.6)'; star(z, x, 33, 8); }
  // two columns of signs in sunk relief
  const x0 = 24, cw = (w - 48) / 2;
  for (const g2 of [z, c]) { g2.strokeStyle = g2 === z ? '#3a3a3a' : 'rgba(110,60,36,.7)'; g2.lineWidth = 3; for (let i = 0; i < 3; i++) { g2.beginPath(); g2.moveTo(x0 + i * cw, 82); g2.lineTo(x0 + i * cw, h); g2.stroke(); } }
  const ink = [PIG.blue, PIG.red, PIG.green, PIG.blue, PIG.gold, PIG.sky];
  for (let k = 0; k < 2; k++) {
    const signs = [...COLS[(k + v) % 2]];
    let y = 92 + k * 6, i = v * 5;
    while (y < h) {
      const s = signs[i++ % signs.length], hh = 70 + rnd() * 8, cx = x0 + cw * (k + .5);
      for (const g2 of [z, c]) { g2.font = `72px ${G}`; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.save(); g2.translate(cx, y + hh / 2); g2.scale(.98, .92); }
      z.filter = 'blur(1.6px)'; z.fillStyle = '#2a2a2a'; z.strokeStyle = '#2a2a2a'; z.lineWidth = 4; z.strokeText(s, 0, 0); z.filter = 'none'; z.fillStyle = '#6a6a6a'; z.fillText(s, 0, 0);
      c.globalAlpha = .78; c.fillStyle = ink[(i * 7 + k) % ink.length]; c.strokeStyle = c.fillStyle; c.lineWidth = 3; c.strokeText(s, 0, 0); c.fillText(s, 0, 0); c.globalAlpha = 1;
      z.restore(); c.restore(); y += hh;
    }
  }
  // worn away paint and a few chips
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(214,196,160,${rnd() * .5})`; const r = rnd() * 16; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, r, r * .4, rnd() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < 26; i++) { const e = rnd() < .5 ? rnd() * 9 : w - rnd() * 9, y = rnd() * h, r = 4 + rnd() * 10; z.fillStyle = 'rgba(20,20,20,.75)'; blob(z, e, y, r); c.fillStyle = 'rgba(232,218,188,.8)'; blob(c, e, y, r); }
  return [a, b, 2.4];
}
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i & 1 ? r * .34 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
function blob(g, x, y, r) { g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, q = r * (.6 + rnd() * .6); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }

// Fill a path as a smooth rounded volume between two heights.
function puff(z, path, lo, hi, rr) {
  const n = 9;
  z.save(); z.clip(path);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), e = Math.sqrt(1 - (1 - t) ** 2), v = lo + (hi - lo) * e | 0;
    z.fillStyle = `rgb(${v},${v},${v})`;
    if (!i) { z.fill(path); continue; }
    // paint everything further than t * rr from the outline, by painting over the outline side first
    z.fill(path);
  }
  for (let i = 0; i < 16; i++) {
    const t = i / 15, e = Math.sqrt(1 - (1 - t) ** 2), v = lo + (hi - lo) * e | 0;
    z.strokeStyle = `rgb(${v},${v},${v})`;
  }
  z.fillStyle = `rgb(${hi},${hi},${hi})`; z.fill(path);
  for (let i = 15; i >= 0; i--) {
    const t = i / 15, e = Math.sqrt(1 - (1 - t) ** 2), v = lo + (hi - lo) * e | 0;
    z.strokeStyle = `rgb(${v},${v},${v})`; z.lineWidth = Math.max(.6, t * rr * 2); z.lineJoin = 'round'; z.stroke(path);
  }
  z.restore();
}

// The falcon, facing left, 16 x 20 units at 24 px. The disc sits at (8, 4.6).
function falcon() {
  const S = 24, w = 16 * S, h = 20 * S, a = cv(w, h), b = cv(w, h), c = a.getContext('2d'), z = b.getContext('2d');
  c.scale(S, S); z.scale(S, S);
  const P = d => new Path2D(d);
  const body = P('M5.2 9.6 C5.4 8.2 6.7 7.4 8.1 7.5 C9.6 7.6 10.5 8.7 10.6 10 C10.8 11.4 11.9 12.4 12.4 14.2 C12.8 15.7 13.2 17 14.3 18.6 L12.4 18.4 C11.8 18.2 11.3 17.7 10.9 17 L10.3 17.2 L10.2 18.1 L8.9 18.1 L8.6 17.4 L7.9 17.4 L7.6 18.1 L6.4 18.1 L6.5 16.6 C5.6 15.4 5.1 13.8 5.3 12.2 C5.4 11.3 5.3 10.6 5.2 9.6 Z');
  const head = P('M4.1 10.3 C4 9.7 4.4 9.3 5 9 C5.4 7.8 6.6 7.1 8 7.2 C9.7 7.3 10.6 8.4 10.5 9.8 C10.4 11 9.3 11.7 7.8 11.6 C6.5 11.5 5.8 11 5.2 10.4 C4.8 10.2 4.5 10.4 4.1 10.3 Z');
  const wing = P('M7.6 11.4 C9.2 11 10.8 11.8 11.6 13.4 C12.3 14.9 12.7 16.7 13.6 18.2 C12 17.9 10.6 17 9.4 15.8 C8.2 14.6 7.2 12.8 7.6 11.4 Z');
  const base = P('M3.6 18 L14.9 18 L15.2 20 L3.2 20 Z'), beak = P('M4.05 10.35 C3.7 9.8 4.2 9.2 5 9.1 C5.3 9.4 5.2 10 4.9 10.2 C4.6 10.2 4.4 10.5 4.05 10.35 Z');
  const disc = new Path2D(); disc.arc(8, 4.6, 3, 0, 7);
  puff(z, base, 60, 130, .5); puff(z, body, 40, 190, 2.4); puff(z, wing, 120, 225, 1.1); puff(z, head, 90, 230, 1.9); puff(z, beak, 150, 240, .5); puff(z, disc, 60, 235, 2.2);
  const stone = c.createLinearGradient(4, 6, 13, 19); stone.addColorStop(0, '#4c4a50'); stone.addColorStop(1, '#2b2a31');
  c.fillStyle = stone; c.fill(base); c.fill(body); c.fill(head); c.fill(wing);
  c.save(); c.clip(body); speckle(c, 16, 20, 0, 0); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '190,180,175' : '10,8,14'},${rnd() * .3})`; c.fillRect(rnd() * 16, rnd() * 20, .07, .05); } c.restore();
  // feathers
  for (const g of [z, c]) {
    g.save(); g.clip(wing); g.strokeStyle = g === z ? 'rgba(50,50,50,.75)' : PIG.gold; g.lineWidth = g === z ? .13 : .075; g.globalAlpha = g === z ? 1 : .9;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(7.7 + i * .5, 12.9 - i * .1); g.bezierCurveTo(8.4 + i * .55, 14.4 - i * .15, 9.8 + i * .5, 16.4 - i * .2, 13.4 + i * .12, 18.3 - i * .15); g.stroke(); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(7.9 + i * .62 + r * .22, 11.9 + r * .62 + i * .12, .36, .2, 2.9); g.stroke(); }
    g.restore();
    g.strokeStyle = g === z ? 'rgba(60,60,60,.8)' : PIG.gold; g.lineWidth = .1;
    g.save(); g.clip(body); for (let r = 0; r < 4; r++) { g.beginPath(); g.moveTo(4.8, 11.4 + r * .42); g.quadraticCurveTo(6.2, 12.3 + r * .46, 7.9, 11.9 + r * .4); g.stroke(); } g.restore();
  }
  c.fillStyle = '#d6a035'; c.fill(beak);
  // eye with its falcon mark
  c.strokeStyle = '#e0ad42'; c.lineWidth = .2; c.beginPath(); c.arc(6.3, 9.1, .5, 0, 7); c.stroke(); c.fillStyle = '#16100d'; c.beginPath(); c.arc(6.3, 9.1, .4, 0, 7); c.fill();
  c.lineWidth = .24; c.beginPath(); c.moveTo(6.3, 9.7); c.quadraticCurveTo(6.2, 10.6, 6.8, 11); c.moveTo(6.8, 9.3); c.quadraticCurveTo(7.8, 9.5, 8.3, 10.1); c.stroke();
  z.strokeStyle = '#ddd'; z.lineWidth = .16; z.beginPath(); z.arc(6.3, 9.1, .5, 0, 7); z.stroke();
  const gold = c.createRadialGradient(7, 3.6, .3, 8, 4.6, 3.1); gold.addColorStop(0, '#f0c561'); gold.addColorStop(.6, '#cf9430'); gold.addColorStop(1, '#8e5a1c');
  c.fillStyle = gold; c.fill(disc);
  for (const g of [z, c]) { g.strokeStyle = g === z ? 'rgba(70,70,70,.7)' : 'rgba(110,60,20,.6)'; g.lineWidth = .14; g.beginPath(); g.arc(8, 4.6, 2.45, 0, 7); g.stroke(); }
  c.fillStyle = PIG.gold; c.fillRect(3.4, 18.35, 11.7, .22); c.fillRect(3.3, 19.5, 11.9, .22);
  return [a, b, 5];
}

function clay() {
  const n = 256, a = cv(n, n), b = cv(n, n), c = a.getContext('2d'), z = b.getContext('2d');
  c.fillStyle = '#a39a8c'; c.fillRect(0, 0, n, n); z.fillStyle = '#999'; z.fillRect(0, 0, n, n);
  speckle(c, n, n, 900, .16); speckle(z, n, n, 500, .3);
  for (let i = 0; i < 30; i++) { z.strokeStyle = `rgba(${rnd() < .5 ? 40 : 220},${100},${100},.25)`; z.lineWidth = 6; z.beginPath(); const y = rnd() * n; z.moveTo(0, y); z.quadraticCurveTo(n / 2, y + rnd() * 40 - 20, n, y); z.stroke(); }
  // stamped with the necropolis seal
  for (const [x, y] of [[64, 64], [192, 64], [64, 192], [192, 192]]) {
    z.save(); z.translate(x, y); z.rotate(rnd() * .3 - .15); z.fillStyle = '#4a4a4a'; z.filter = 'blur(2px)'; z.beginPath(); z.ellipse(0, 0, 34, 46, 0, 0, 7); z.fill(); z.filter = 'none'; z.fillStyle = '#c4c4c4'; z.font = `52px ${G}`; z.textAlign = 'center'; z.textBaseline = 'middle'; z.fillText('\u{131A3}', 0, 2); z.restore();
    c.fillStyle = 'rgba(150,38,20,.72)'; c.beginPath(); c.ellipse(x, y, 34, 46, 0, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(70,40,28,.7)'; z.strokeStyle = '#222'; for (let i = 0; i < 5; i++) { let x = rnd() * n, y = rnd() * n; for (const g of [c, z]) { g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); } for (let k = 0; k < 7; k++) { x += rnd() * 36 - 18; y += rnd() * 30; c.lineTo(x, y); z.lineTo(x, y); } c.stroke(); z.stroke(); }
  return [a, b, 2.6];
}
function wax() {
  const n = 256, a = cv(n, n), b = cv(n, n), c = a.getContext('2d'), z = b.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, n); g.addColorStop(0, '#c2331f'); g.addColorStop(1, '#7e1410'); c.fillStyle = g; c.fillRect(0, 0, n, n);
  z.fillStyle = '#777'; z.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) { const x = rnd() * n, l = 40 + rnd() * 200, r = 6 + rnd() * 10; z.filter = 'blur(3px)'; z.fillStyle = `rgba(210,210,210,.5)`; z.beginPath(); z.roundRect(x, -20, r * 2, l, r); z.fill(); }
  z.filter = 'blur(2px)'; z.fillStyle = '#333'; z.beginPath(); z.arc(128, 128, 70, 0, 7); z.fill(); z.fillStyle = '#c8c8c8'; z.font = `110px ${G}`; z.textAlign = 'center'; z.textBaseline = 'middle'; z.fillText('\u{131F6}', 128, 134); z.filter = 'none';
  return [a, b, 3.4];
}

// One atlas for colour, one for normals. rects in 0..1
export function atlas() {
  const parts = { pillar0: pillar(0), pillar1: pillar(1), falcon: falcon(), clay: clay(), wax: wax() };
  const at = { pillar0: [0, 0], pillar1: [232, 0], falcon: [464, 0], clay: [464, 488], wax: [728, 488] }, AW = 1024, AH = 816;
  const col = cv(AW, AH), nrm = new Uint8Array(AW * AH * 4), g = col.getContext('2d'), uv = {};
  for (const k in parts) {
    const [a, b, s] = parts[k], [x, y] = at[k], n = normals(b, s);
    g.drawImage(a, x, y);
    for (let j = 0; j < b.height; j++) nrm.set(n.subarray(j * b.width * 4, (j + 1) * b.width * 4), ((y + j) * AW + x) * 4);
    uv[k] = [x / AW, y / AH, a.width / AW, a.height / AH];
  }
  return { col, nrm, w: AW, h: AH, uv };
}

// Tiny grains, packed. r = height, g = tone, b = second tone. Every particle wears a patch of this.
export function grains(n = 256) {
  const hgt = new Float32Array(n * n), o = new Uint8Array(n * n * 4);
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * n, y = rnd() * n, r = 1.7 + rnd() * 2.2, t = rnd() * 255, u = rnd() * 255, top = .35 + rnd() * .65, R = Math.ceil(r);
    for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) {
      const q = (k * k + j * j) / (r * r); if (q > 1) continue;
      const h = top * (.55 + .45 * Math.sqrt(1 - q)), p = ((y + j + n | 0) % n) * n + (x + k + n | 0) % n;
      if (h > hgt[p]) { hgt[p] = h; o[p * 4] = h * 255; o[p * 4 + 1] = t; o[p * 4 + 2] = u; o[p * 4 + 3] = 128 - (j * .8 + k * .5) / r * 100; }
    }
  }
  return { data: o, n };
}

// Painted on the back walls (colour) and cut into the front of the rock (alpha = depth, colour = pigment).
export const PX = 10;
export function walls(lv) {
  const w = W * PX, h = (H - TOP) * PX, back = cv(w, h), front = cv(w, h), c = back.getContext('2d'), f = front.getContext('2d');
  s0 = 77;
  for (const g of [c, f]) g.setTransform(PX, 0, 0, PX, 0, -TOP * PX);
  for (const { x, y } of lv.goals) {
  const L = x - 9;
  c.fillStyle = '#c99a5b'; c.fillRect(L, y - 12, 18, 28);
  c.fillStyle = '#1b3a72'; c.fillRect(L, y - 12, 18, 11.4);
  c.fillStyle = '#e0ae45'; for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) star(c, L + .8 + i * 1.5 + (j & 1) * .75, y - 11.4 + j * 1.25, .42);
  const strip = (yy, hh, col) => { c.fillStyle = col; c.fillRect(L, yy, 18, hh); };
  strip(y - .7, .3, PIG.white); strip(y - .4, .9, PIG.red); strip(y + .5, .25, PIG.white);
  for (let i = 0; i < 24; i++) { c.fillStyle = [PIG.blue, PIG.green, PIG.red, PIG.gold][i % 4]; c.fillRect(L + i * .75, y + .75, .66, 1.1); }
  strip(y + 1.85, .25, PIG.white);
  c.fillStyle = '#7a3b22'; c.font = `3px ${G}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  [...'\u{132F9}\u{131F3}\u{13080}\u{132BD}\u{1320C}'].forEach((s, i) => { c.fillStyle = [PIG.blue, PIG.red, '#4a2616', PIG.green, PIG.red][i]; c.fillText(s, L + 2 + i * 3.5, y + 4.4); });
  strip(y + 6.6, .22, PIG.red); strip(y + 7, 6, '#8c4a2a'); strip(y + 7, .2, PIG.gold);
  }
  // courses of stone in the shafts
  for (const s of lv.shafts) for (let j = -2; j < 24; j++) {
    c.strokeStyle = 'rgba(40,20,14,.5)'; c.lineWidth = .16; c.beginPath(); c.moveTo(s.x - 8, j * 3.4); c.lineTo(s.x + 8, j * 3.4);
    for (let i = -1; i < 3; i++) { const q = s.x - 6 + i * 4.6 + (j & 1) * 2.3; c.moveTo(q, j * 3.4); c.lineTo(q, j * 3.4 + 3.4); } c.stroke();
  }
  // marks beside each shaft, one for every step a pillar can sink
  const solid = (px, py) => { let c2 = false; for (const p of lv.open) { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > py !== p[j][1] > py && px < (p[j][0] - p[i][0]) * (py - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; c2 ||= k; } return !c2; };
  f.lineCap = 'round'; f.strokeStyle = '#fbe9c4'; f.lineWidth = .46;
  for (const s of lv.shafts) for (let k = s.hang ? 0 : s.k | 0; k <= (s.hang ? 6 : s.k + s.sink); k++) for (const e of [-1, 1]) {
    const x0 = s.x + e * 6.9, x1 = s.x + e * 8.3, yy = stop(k); if (!solid(x0, yy) || !solid(x1 + e * .3, yy)) continue;
    f.beginPath(); f.moveTo(x0, yy); f.lineTo(x1, yy); f.stroke();
  }
  // strokes under each room: the marks of sand it holds
  f.lineWidth = .74;
  for (const t of lv.tallies) for (let i = 0; i < t.n; i++) { const q = t.x + (i - (t.n - 1) / 2) * 1.7; f.beginPath(); f.moveTo(q, t.y - 1.2); f.lineTo(q + (rnd() - .5) * .2, t.y + 1.2); f.stroke(); }
  return { back, front };
}
export const ready = async () => { await Promise.all([document.fonts.load(`40px ${G}`, '\u{131F3}'), document.fonts.load('700 40px Rokkitt')]).catch(() => {}); };
