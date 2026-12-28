// Ground plans that the later tombs are made of. Each asks v(name, choices) for its numbers:
// tools/find.mjs lets v pick at random and keeps what is hard to solve, src/levels.js plays the picks back.
import { stop } from './plan.js';

const WA = [0, 9, 13, 16, 17.5, 19, 20], WU = [0, 11, 14, 17], RUN = [[], [5, 6], [6, 7, 8, 9], [7, 9, 11, 13], [8, 10, 12, 14, 16], [10, 13, 16], [10, 13, 16]];
// a room beside pillar p, perhaps with a store above it
const side = (l, v, p, s, n, marks, stores = [0]) => {
  const m = v(n, marks); if (!m) return;
  l.aside(p, s, m, { w: WA[m], run: v(n + 'r', RUN[m]) });
  const q = v(n + 's', stores); if (q) l.silo(q, { w: 8, up: v(n + 'u', [4, 7]), seal: v(n + 'w', [0]) ? { wax: true } : {} });
};
const door = (l, v, p, s, n, marks) => { const m = v(n, marks); if (m) l.door(p, s, m, v(n + 'm', [1, 2, 3]), { w: WA[m], run: v(n + 'r', RUN[m]) }); };
const under = (l, v, p, n, marks) => { const m = v(n, marks); if (m) l.under(p, m, { w: WU[m] }); };

// One pillar, many rooms
export function solo(l, v) {
  const turn = !!v('turn', [0]), g = v('g', [4, 5, 6]), x = v('x', [40, 46, 52]), p = l.pillar(x, { sink: v('sink', [6, 7]), h: v('h', [31]), dir: -1, turn });
  if (turn) l.conduit(p, -1, v('lc', [1, 2, 3]), x - v('lx', [20, 24]), p, -1, v('L', [1, 2, 3]), { w: 13 }); else side(l, v, p, -1, 'L', [0, 1, 2, 3, 4], v('LS', [[0]]));
  door(l, v, p, -1, 'Ld', [0, 1, 2, 3]);
  under(l, v, p, 'U', [0, 1, 2]);
  const rc = v('rc', [0]);
  if (rc) l.conduit(p, 1, rc, x + v('rx', [18, 21]), p, 1, v('R', [1, 2, 3]), { w: 13 }); else side(l, v, p, 1, 'R', [0, 1, 2, 3, 4], v('RS', [[0]]));
  door(l, v, p, 1, 'Rd', [0, 1, 2, 3]);
  return l.hall(g, x + 5, 86).falcon(90, g).sun(x);
}

// Two pillars. route: over (or through) the second, up from its mirror, or a sun and a falcon each
export function duo(l, v) {
  const route = v('route', ['over', 'up', 'twin']), twin = route === 'twin', hang = v('rope', [0]), qk = hang ? v('hk', [3, 4, 5, 6]) : v('qk', [0, 1, 2]), qd = hang && v('qd', [0, 1, 2]), a = hang === 'dry' && route === 'up' ? qk + qd : v('a', [2, 3, 4, 5]), px = v('px', twin ? [35, 38] : [27, 30, 33]), qx = twin ? 100 - px : v('qx', [64, 67, 70]);
  const win = v('win', [0]), b = twin ? v('b', [2, 3, 4, 5]) : a;
  const p = l.pillar(px, { k: v('pk', [0, 1]), sink: v('ps', [5, 6]), h: v('ph', [28, 31]), dir: twin ? 1 : -1, turn: !!v('pt', [0]) });
  const top = route === 'up' || twin ? undefined : 2.4;
  const q = hang ? l.pillar(qx, { k: qk, sink: 0, h: v('qh', [14, 18, 24]), dir: route === 'up' ? 1 : undefined, hang: true, drop: qd, win, top: 2.4 })
    : l.pillar(qx, { k: qk, sink: v('qs', [4, 5]), h: v('qh', [22, 28]), dir: route === 'up' ? 1 : twin ? -1 : undefined, win, top: route === 'up' ? 3.4 : top });
  if (hang) { l.rope(p, q, hang === 'dry'); if (hang === 'dry') { const f = v('bh', [1, 2, 3]); l.hall(f, px + 5, qx + 2); } }
  const lc = v('pt', [0]) ? v('lc', [1, 2, 3]) : 0;
  if (lc) l.conduit(p, -1, lc, px - 19, p, -1, v('PL', [1, 2]), { w: 12 }); else side(l, v, p, -1, 'PL', [0, 1, 2, 3], v('PS', [[0]]));
  if (!lc) door(l, v, p, -1, 'Pd', v('PD', [[0]]));
  under(l, v, p, 'PU', [0, 1, 2]);
  if (hang) side(l, v, p, 1, 'PR', [0, 1, 2, 3, 4], v('PS', [[0]]));
  else {
    const mid = v('mid', ['share', 'melt', 'both']), m = v('M', [1, 2, 3, 4, 5]);
    if (mid === 'melt') l.conduit(p, 1, v('mc', [1, 2, 3, 4]), v('mx', [45, 48, 51]), q, -1, Math.min(m, 3), { w: v('mw', [10, 12]) });
    else if (mid === 'pit') l.pit(p, q, m, { w: v('mw', [12, 15]) });
    else if (mid === 'flood') l.cellar(p, q, v('mc', [1, 2, 3]), 50, Math.max(3, m), 17);
    else { l.between(p, q, m, { w: WA[m] - 1 }); const s = v('Ms', v('MS', [[0]])); if (s) l.silo(s, { w: 8, dx: 0, up: v('Mu', [8, 11]) }); }
    under(l, v, q, 'QU', [0, 1, 2]);
    side(l, v, q, 1, 'QR', [0, 1, 2, 3, 4], v('QS', [[0]]));
    door(l, v, q, 1, 'Qd', v('QD', [[0]]));
  }
  if (twin) return l.hall(a, 14, px - 5).falcon(9, a).hall(b, qx + 5, 86).falcon(91, b, { face: 1 }).sun(px).sun(qx);
  if (route === 'over') l.hall(a, px + 5, 86).falcon(91, a); else l.hall(a, px + 5, qx - 5).mirror(qx, stop(0), 1).hall(0, qx - 5, 86).falcon(91, 0, { up: 5 });
  return l.sun(px);
}

// Three in a row under one sun: the light goes over or through the middle one and up from the last
export function row(l, v) {
  const dry = v('rope', [0]), rk = dry ? v('hk', [3, 4, 5]) : v('rk', [0, 1, 2]), rd = dry && v('rd', [0, 1, 2]), a = dry === 'dry' ? rk + rd : v('a', [3, 4, 5]), pk = v('pk', [0, 1]), p = l.pillar(20, { k: pk, sink: v('ps', [5, 6]), h: v('ph', [28]), dir: -1 });
  const q = l.pillar(50, { k: v('qk', [2, 3]), sink: v('qs', [3, 4]), h: v('qh', [23, 28]), win: v('win', [0]), top: 14 });
  const r = dry ? l.pillar(80, { k: rk, sink: 0, h: 16, dir: 1, hang: true, drop: rd, top: 2.4 }) : l.pillar(80, { k: rk, sink: v('rs', [4, 5]), h: v('rh', [23, 28]), dir: 1, top: 3.4 });
  if (dry) { l.rope(p, r, dry === 'dry'); if (dry === 'dry') l.hall(v('bh', [1, 2, 3]), 25, 82); }
  side(l, v, p, -1, 'PL', [0, 1]); under(l, v, p, 'PU', [0, 1, 2]);
  const m = v('mid', ['pit', 'melt', 'flood']), n = v('M', [1, 2, 3, 4]);
  if (m === 'pit') l.pit(p, q, n, { w: v('mw', [10, 13]) }); else if (m === 'melt') l.conduit(p, 1, v('mc', [1, 2, 3, 4]), 33, q, -1, Math.min(n, 3), { w: 10 }); else l.cellar(p, q, v('mc', [1, 2, 3]), 36, Math.max(3, n), 13);
  if (!dry && !v('qr', [0, 1])) l.pit(q, r, v('N', [1, 2, 3, 4]), { w: v('nw', [10, 13]) }); else { side(l, v, q, 1, 'N', [1, 2]); }
  under(l, v, q, 'QU', [0, 1, 2]);
  if (!dry) { under(l, v, r, 'RU', [0, 1, 2]); side(l, v, r, 1, 'RR', [0, 1, 2]); }
  return l.hall(a, 25, 75).mirror(80, stop(0), -1).hall(0, 55, 75).falcon(50, 0, { up: 5, face: 1 }).sun(20);
}

// The sun in the middle falls on crystal: half turns left, half goes on down to the pillar
export function cross(l, v) {
  const c = v('c', [1, 2]), a = v('a', [4, 5, 6]), p = l.pillar(50, { k: c + 1, sink: v('ps', [4, 5]), h: v('ph', [23, 26]), dir: -1, top: undefined });
  l.mirror(50, stop(c), 1, { glass: true });
  const kq = v('qk', [0, 1]), kr = v('rk', [0, 1, 2]), win = v('win', [0]), rwin = v('rwin', [0]);
  const q = l.pillar(29, { k: kq, sink: v('qs', [4, 5]), h: v('qh', [28]), win, top: 3 }), r = l.pillar(71, { k: kr, sink: v('rs', [4, 5]), h: v('rh', [28]), win: rwin, top: 3 });
  l.pit(q, p, v('M', [1, 2, 3]), { w: 6.4 }); l.pit(p, r, v('N', [1, 2, 3]), { w: 6.4 });
  under(l, v, p, 'PU', [0, 1, 2]); under(l, v, q, 'QU', [0, 1]); under(l, v, r, 'RU', [0, 1]);
  side(l, v, q, -1, 'QL', [0, 1, 2, 3], v('QS', [[0]])); side(l, v, r, 1, 'RR', [0, 1, 2, 3], v('RS', [[0]]));
  return l.hall(c, 14, 45).falcon(9, c).hall(a, 55, 86).falcon(91, a, { face: 1 }).sun(50);
}

// The light goes down a stair shaft, to a falcon deep below, over or through a second pillar that stands down there
export function stairs(l, v) {
  const a = v('a', [3, 4, 5]), d = v('L0', [7, 8, 9]), xd = v('mx', [46, 49]), win = v('win', [0]), px = v('px', [27, 30]), turn = !!v('pt', [0]);
  const p = l.pillar(px, { k: v('pk', [0, 1]), sink: v('ps', [5, 6]), h: v('ph', [28, 31]), dir: -1, turn });
  const k = d - v('qd', [1, 2, 3]), q = l.pillar(v('qx', [66, 69]), { k, sink: v('qs', [3, 4]), h: win ? 5 * win + v('qh', [6, 9]) : v('qh', [6, 9]) + 8, win, top: 4 + 5 * k });
  const lc = turn ? v('lc', [1, 2, 3]) : 0;
  if (lc) l.conduit(p, -1, lc, px - 19, p, -1, v('PL', [1, 2]), { w: 12 }); else { side(l, v, p, -1, 'PL', [0, 1, 2, 3], v('PS', [[0]])); door(l, v, p, -1, 'Pd', v('PD', [[0]])); }
  under(l, v, p, 'PU', [0, 1, 2]);
  const m = v('M', [0, 1, 2, 3, 4, 5]); if (m) l.between(p, q, m, { w: WA[m] - 1 });
  under(l, v, q, 'QU', [0, 1, 2]); side(l, v, q, 1, 'QR', [0, 1, 2, 3], v('QS', [[0]])); door(l, v, q, 1, 'Qd', v('QD', [[0]]));
  l.hall(a, px + 5, xd + 2.5).mirror(xd, stop(a), -1).duct(xd, stop(a) - 2.5, stop(d) + 2.5).mirror(xd, stop(d), -1);
  return l.hall(d, xd - 2.5, 86).falcon(90, d).sun(px);
}
