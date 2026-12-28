import { Sim, MARK } from './sim.js';
import { LEVELS, NAMES, LINES, WON, CHAPTERS } from './levels.js';
import { Gfx } from './gfx.js';
import { ready } from './art.js';
import { ANSWERS } from './answers.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), root = document.documentElement;
const GLYPH = ['\u{131F3}', '\u{133E4}\u{133E4}\u{133E4}', '\u{131F6}', '\u{13209}', '\u{1339F}', '\u{13079}', '\u{132BD}', '\u{13217}', '\u{131A3}', '\u{13080}', '\u{132A8}', '\u{1320C}'];
const GLYPHS = [...GLYPH, ...'\u{132F9}\u{13216}\u{13153}\u{133CF}\u{13143}\u{131CB}\u{132B5}\u{1308B}\u{13193}\u{1309D}\u{13171}\u{131FC}\u{130ED}\u{1339B}\u{131B8}\u{13296}\u{13300}\u{1313F}\u{13191}\u{132AA}'];
const chapter = n => { let from = 0; for (const c of CHAPTERS) { if (n < from + c.n) return { ...c, from, k: n - from }; from += c.n; } };

let gfx, sim, lv, at = 0, past = [], track = [], back = null, shards = [], hot = -1, moved = false, time = 0, first = true, hinted = null;
let done = []; try { done = JSON.parse(localStorage.getItem('akhet')) || []; } catch {}
const keep = () => { try { localStorage.setItem('akhet', JSON.stringify(done)); } catch {} };
const say = (t, ms = 3600) => { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => $('say').classList.remove('on'), ms); };

function open(n) {
  at = n; lv = LEVELS[n](); sim = new Sim(lv); past = []; track = []; back = null; shards = []; hot = -1; hinted = null;
  root.classList.toggle('night', lv.sky === 'moon' || lv.sky === 'dusk'); document.body.classList.toggle('first', first);
  $('title').textContent = first ? 'Akhet' : lv.name; { const c = chapter(n); $('line').textContent = LINES[n] || `${c.name}, ${c.k + 1} of ${c.n}`; } $('won').hidden = true; $('say').classList.remove('on');
  gfx.level(sim, n * 1.37 + 2); gfx.glow = 0; fit(); gfx.fade = 0;
  // real buttons over the seals and mirrors, so keys and screen readers work too
  const box = $('spots'); box.textContent = '';
  const add = (o, kind) => { const b = document.createElement('button'); b.o = o; b.kind = kind; b.setAttribute('aria-label', kind === 's' ? `Break clay seal ${o.id + 1}` : `Turn mirror ${o.id + 1}`); b.onclick = e => act(e.detail ? near(e) : b); b.onpointermove = e => { if (e.pointerType === 'mouse') hot = near(e); }; b.onfocus = () => { if (b.matches(':focus-visible')) hot = b; }; b.onpointerleave = b.onblur = () => { hot = -1; }; box.append(b); o.b = b; };
  sim.seals.filter(s => !s.wax).forEach(s => add(s, 's')); sim.mirrors.filter(m => m.turn).forEach(m => add(m, 'm'));
  place(); tools();
}
function fit() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  gfx.size(w, h, devicePixelRatio || 1, lv, { b: h < 520 ? 40 : 66 }); gfx.bake(); place();
}
function place() {
  for (const b of $('spots').children) {
    const o = b.o, [x, y] = b.kind === 's' ? [o.x, o.y] : sim.mirrorAt(o), [cx, cy] = gfx.toCss(x, y - (b.kind === 'm' ? .8 : 0));
    b.hidden = b.kind === 's' ? !o.on : false; b.style.left = cx + 'px'; b.style.top = cy + 'px';
    const w = b.kind === 's' ? o.w + 2 : 7, h = b.kind === 's' ? o.h + 1 : 7; b.style.width = w * gfx.css + 'px'; b.style.height = h * gfx.css + 'px';
  }
}
// Targets are wider than what they stand for, so they overlap: the closest one is meant.
const near = e => { let best = null, d = 1e9; for (const b of $('spots').children) if (!b.hidden) { const l = Math.hypot(parseFloat(b.style.left) - e.clientX, parseFloat(b.style.top) - e.clientY); if (l < d) { d = l; best = b; } } return best; };
const tools = () => { $('undo').disabled = $('again').disabled = !past.length; };

function act(b) {
  audio.wake();
  if (back || sim.won) return;
  const o = b.o; if (b.kind === 's' && !o.on) return;
  past.push(sim.save()); track = []; hinted = null; $('undo').classList.remove('call');
  if (b.kind === 's') sim.open(o); else { const a = o.a; sim.turn(o); o.spin = [a, o.dir, 0]; }
  if (first) { first = false; document.body.classList.remove('first'); $('title').textContent = lv.name; }
  if (hot === b && b.kind === 's') hot = -1;
  tools();
}
function undo(all) {
  audio.wake();
  if (!past.length || back) return;
  $('won').hidden = true; $('undo').classList.remove('call'); hinted = null;
  const to = all ? past[0] : past[past.length - 1]; if (all) past = []; else past.pop();
  back = { to, k: track.length - 1, step: Math.max(1, track.length / 42) }; audio.play('rewind'); tools();
}
function hint() {
  audio.wake();
  if (sim.won || back) return;
  const seals = sim.seals.map(s => +s.on).join('') + sim.ropes.filter(q => q.dry).map(q => +q.on).join(''), dirs = sim.mirrors.map(m => m.dir > 0 ? 'a' : 'b').join(''), ys = sim.bodies.map(b => (b.y - b.y0) / MARK);
  if (!sim.still) return say('Let the sand settle first.', 2000);
  let best = null, bd = 1e9;
  for (const [s, d, y, move] of ANSWERS[at] || []) if (s === seals && d === dirs) { const e = y.reduce((t, v, i) => t + Math.abs(v - ys[i]), 0); if (e < bd) { bd = e; best = move; } }
  if (best && bd < 1.2) { const o = best[0] === 'm' ? sim.mirrors[+best.slice(1)] : sim.seals[+best]; hinted = o.b; say(best[0] === 'm' ? 'Turn this mirror.' : 'Break this seal.'); }
  else if (past.length) { $('undo').classList.add('call'); say('The light can no longer get there. Rewind a move.'); }
}

function step() {
  if (back) {
    const f = track[Math.max(0, back.k | 0)];
    if (f && back.k >= 0) { sim.n = f.x.length; sim.x.set(f.x); sim.y.set(f.y); f.b.forEach((y, i) => { sim.bodies[i].y = y; }); f.s.forEach(([on, h], i) => { sim.seals[i].on = on; sim.seals[i].heat = h; }); f.m.forEach((a, i) => { sim.mirrors[i].a = a; }); f.q.forEach(([on, h], i) => { sim.ropes[i].on = on; sim.ropes[i].heat = h; }); sim.light(); sim.won = false; sim.events.length = 0; back.k -= back.step; gfx.glow *= .85; gfx.awake *= .85; }
    else { sim.load(back.to); sim.events.length = 0; back = null; track = []; gfx.glow = gfx.awake = 0; sim.mirrors.forEach(m => { m.spin = null; }); }
    return;
  }
  for (const m of sim.mirrors) if (m.spin) { const s = m.spin; s[2] = Math.min(1, s[2] + 1 / 26); const e = s[2] * s[2] * (3 - 2 * s[2]); m.a = s[0] + (s[1] - s[0]) * e; if (s[2] >= 1) m.spin = null; }
  sim.step();
  if (past.length && !sim.won && (!sim.still || sim.mirrors.some(m => m.spin)) && sim.t % 3 === 0) {
    track.push({ x: Float32Array.from(sim.x.subarray(0, sim.n)), y: Float32Array.from(sim.y.subarray(0, sim.n)), b: sim.bodies.map(b => b.y), s: sim.seals.map(s => [s.on, s.heat]), m: sim.mirrors.map(m => m.a), q: sim.ropes.map(q => [q.on, q.heat]) });
    if (track.length > 260) track = track.filter((_, i) => i & 1);
  }
  for (const e of sim.events.splice(0)) {
    audio.play(e.kind);
    if (e.kind === 'break') for (let i = 0; i < 16; i++) { const s = e.s; shards.push({ x: s.x + (Math.random() - .5) * s.w, y: s.y + (Math.random() - .5) * s.h, vx: (Math.random() - .5) * 26, vy: -Math.random() * 16, r: .35 + Math.random() * .75, a: Math.random() * 6, w: (Math.random() - .5) * .4, t: 0 }); }
    if (e.kind === 'burn') { const [x, y] = e.q.at, w = sim.bodies.find(b => Math.abs(Math.abs(b.x - x) - 4.7) < .1)?.x ?? x; for (let i = 0; i < 18; i++) shards.push({ x: w + (i & 1 ? 4.7 : -4.7), y: y + (Math.random() - .5) * 2, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14, r: .18 + Math.random() * .3, a: Math.random() * 6, w: (Math.random() - .5) * .4, t: 0 }); }
    if (e.kind === 'won') { if (!done.includes(at)) { done.push(at); keep(); } setTimeout(() => { if (!sim.won) return; $('wonline').textContent = WON[at]; $('next').textContent = at + 1 < LEVELS.length ? 'Next tomb' : 'All tombs'; $('won').hidden = false; $('say').classList.remove('on'); }, lv.sky === 'moon' ? 3600 : 1500);
      if (lv.sky === 'moon') setTimeout(() => { if (sim.won) { lv.sky = 'dawn'; gfx.dawn(); root.classList.remove('night'); } }, 1900); }
  }
  shards = shards.filter(s => (s.t += 1 / 60) < 1.1); for (const s of shards) { s.vy += 1.6; s.x += s.vx / 60; s.y += s.vy / 60; s.a += s.w; }
}

let last = 0, acc = 0, slow = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; time += dt; acc = Math.min(acc + dt * 78, 3);
  while (acc >= 1) { step(); acc--; }
  if (sim.won) { gfx.glow += (1.6 - gfx.glow) * Math.min(1, dt * 1.6); gfx.awake += (1 - gfx.awake) * Math.min(1, dt * 1.3); }
  gfx.fade = Math.min(1, gfx.fade + dt * 1.8); sim.shards = shards;
  audio.follow(back ? 90 : sim.flow || 0, back ? 0 : sim.grind || 0);
  if (sim.mirrors.some(m => m.turn)) place(); else for (const s of sim.seals) if (s.b && s.b.hidden === s.on) s.b.hidden = !s.on;
  const h = hinted || (hot !== -1 ? hot : !past.length && at === 0 ? sim.seals[0].b : null); let glow = null;
  if (h && !sim.won) { const o = h.o, [x, y] = h.kind === 's' ? [o.x, o.y] : sim.mirrorAt(o); if (h.kind !== 's' || o.on) glow = [x, y - .5, h.kind === 's' ? Math.max(o.w, o.h) * .9 : 6, h === hot && h !== hinted ? .85 : .55 + .5 * Math.sin(time * 4.2)]; }
  gfx.frame(sim, time, glow);
  // too slow for this screen: draw fewer pixels
  if (!q.has('q') && document.visibilityState === 'visible') { frames++; if (dt > .026) slow++; if (frames > 70) { if (slow > 42 && gfx.scale > .5) { gfx.scale *= .8; fit(); } frames = slow = 0; } }
}

$('undo').onclick = () => undo(); $('again').onclick = () => undo(true); $('hint').onclick = hint;
$('next').onclick = () => { if (at + 1 < LEVELS.length) open(at + 1); else tombs(); };
function tombs() {
  $('list').textContent = '';
  const el = (t, text, c) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (c) e.className = c; return e; };
  let i = 0, now = null;
  for (const c of CHAPTERS) {
    const box = el('section'), h = el('h2', c.name), grid = el('div'), got = done.filter(d => d >= i && d < i + c.n).length;
    h.append(el('small', got === c.n ? 'all open' : `${got} of ${c.n}`)); box.append(h, el('p', c.about), grid);
    for (const end = i + c.n; i < end; i++) {
      const n = i, b = el('button', null, done.includes(n) ? 'done' : ''), g = el('i', GLYPHS[n % GLYPHS.length]); g.setAttribute('aria-hidden', 'true'); b.append(g, el('span', NAMES[n]));
      if (done.includes(n)) b.setAttribute('aria-label', NAMES[n] + ', solved'); if (n === at) { b.setAttribute('aria-current', 'true'); now = b; }
      b.onclick = () => { $('tombs').close(); first = false; open(n); }; grid.append(b);
    }
    $('list').append(box);
  }
  $('tombs').showModal(); now?.scrollIntoView({ block: 'center' }); now?.focus({ preventScroll: true });
}
$('pick').onclick = tombs; $('close').onclick = () => $('tombs').close(); $('tombs').onclick = e => { if (e.target === $('tombs')) $('tombs').close(); };
$('sound').onclick = () => { audio.wake(); const on = $('sound').getAttribute('aria-pressed') !== 'true'; $('sound').setAttribute('aria-pressed', on); audio.mute(!on); };
addEventListener('keydown', e => { if (e.ctrlKey && e.key !== 'z' || e.metaKey && e.key !== 'z' || $('tombs').open) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'backspace') undo(); else if (k === 'r') undo(true); else if (k === 'h') hint(); else if (k === 'm') $('sound').click(); else if (k === 'n' && sim.won) $('next').click(); });
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); }); $('view').addEventListener('webglcontextrestored', () => location.reload());
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(fit, 120); });
document.addEventListener('visibilitychange', () => { audio.follow(0, 0); });

try {
  await ready();
  gfx = new Gfx($('view')); if (q.has('q')) gfx.scale = +q.get('q');
  const start = q.has('l') ? q.get('l') - 1 : Math.max(0, LEVELS.findIndex((_, i) => !done.includes(i))); if (start || done.length) first = false;
  open(start);
  if (q.has('dev')) window.A = { get sim() { return sim; }, get lv() { return lv; }, gfx, open, act, undo, hint, get past() { return past; }, get hinted() { return hinted; }, step };
  $('wait').classList.add('gone'); requestAnimationFrame(loop);
} catch (e) { console.error(e); $('wait').textContent = 'This game needs WebGL 2, which this browser does not offer.'; }
