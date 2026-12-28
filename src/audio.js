// All sound is made here: sand as filtered noise that follows the flow, stone as a low grind,
// and a slow plucked string in a desert mode.
let ac, out, music, sand, stone, on = true, next = 0;
const noise = () => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
let nb;
const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { g, b }; };
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(ac.destination);
  nb = noise(); sand = loop('bandpass', 3400, .5); stone = loop('lowpass', 150, 1.2);
  // a room to ring in
  const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  const v = ac.createConvolver(); v.buffer = ir; music = ac.createGain(); music.gain.value = .5; music.connect(out); const w = ac.createGain(); w.gain.value = .5; music.connect(v); v.connect(w).connect(out);
  for (const f of [73.4, 73.7, 110.1]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = .035; o.connect(g).connect(music); o.start(); }
  next = ac.currentTime + 1.5;
}
export function mute(m) { on = !m; if (out) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); }
function pluck(f, t, v = .3, len = 2.8) {   // Karplus-Strong
  const sr = ac.sampleRate, n = sr * len | 0, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), p = Math.round(sr / f);
  for (let i = 0; i < p; i++) d[i] = Math.random() * 2 - 1;
  for (let i = p; i < n; i++) d[i] = (d[i - p] * .5 + d[i - p + 1] * .5) * .9965;
  const s = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 1900; s.buffer = b; g.gain.value = v; s.connect(l).connect(g).connect(music); s.start(t);
}
const D = 146.83, MODE = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16], hz = k => D * 2 ** (MODE[k] / 12);
let at = 4;
export function follow(flow, grind) {
  if (!ac) return;
  const t = ac.currentTime;
  sand.g.gain.setTargetAtTime(Math.min(.24, flow * .0011), t, .08); sand.b.frequency.setTargetAtTime(2600 + Math.min(2200, flow * 7), t, .1);
  stone.g.gain.setTargetAtTime(Math.min(.55, grind * 4.5), t, .06);
  if (on && t > next - .2) {
    const run = Math.random() < .35 ? 3 : 1;
    for (let i = 0; i < run; i++) { at = Math.max(0, Math.min(9, at + (Math.random() * 5 | 0) - 2)); pluck(hz(at) * (Math.random() < .15 ? .5 : 1), next + i * .21, .1 + Math.random() * .08); }
    next += 1.9 + Math.random() * 3.4;
  }
}
function burst(type, f, q, v, len, delay = 0) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + delay; s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * .4, t + len); b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); }
export function play(k) {
  if (!ac) return;
  const t = ac.currentTime;
  if (k === 'break') { burst('bandpass', 1300, .8, .9, .12); burst('lowpass', 240, 1, 1.1, .3); burst('bandpass', 2600, 2, .35, .1, .07); burst('bandpass', 1900, 2, .25, .1, .14); }
  if (k === 'melt') { burst('highpass', 4200, .5, .2, .9); pluck(hz(6), t, .25); pluck(hz(8), t + .12, .22); }
  if (k === 'burn') { burst('highpass', 5200, .7, .3, .7); burst('bandpass', 1100, 3, .5, .16, .05); burst('lowpass', 130, 1, 1.4, .5, .28); }
  if (k === 'turn') { for (const [f, v] of [[1240, .07], [1868, .045], [2970, .025]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + .8); o.connect(g).connect(music); o.start(); o.stop(t + .8); } }
  if (k === 'rewind') { burst('bandpass', 700, 1.4, .3, .5); }
  if (k === 'won') [0, 4, 7, 9].forEach((n, i) => { pluck(hz(n), t + i * .16, .34, 4); pluck(hz(n) / 2, t + i * .16, .2, 4); });
}
