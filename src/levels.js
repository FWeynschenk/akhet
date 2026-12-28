import { Plan, stop } from './plan.js';
import * as SHAPES from './shapes.js';
import { FOUND } from './found.js';

// The first twelve teach the rules, one tomb at a time. All of these are laid out by hand.
const VALLEY = [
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

// One tomb by hand for each thing that is new, before the chapter that explores it.
const DOOR = () => {
  const l = new Plan({ name: 'The high door', sky: 'morning', tune: { 0: 1.034 }, fit: true }), p = l.pillar(44, { sink: 6, h: 31, dir: -1 });
  l.aside(p, -1, 3, { w: 16, run: 11 }).door(p, 1, 3, 2, { w: 14, run: 9 });
  return l.hall(5, 49, 86).falcon(90, 5).sun(44).done();
};
const GRANARY = () => {
  const l = new Plan({ name: 'The granary', sky: 'noon', tune: { 0: .922, s0: 1.096 }, fit: true }), p = l.pillar(40, { sink: 6, h: 31, dir: -1 });
  l.aside(p, 1, 4, { w: 17.5, run: 14 }).silo(2, { w: 8, up: 6 }).under(p, 1, { w: 11 });
  return l.hall(3, 45, 86).falcon(90, 3).sun(40).done();
};
const WINDOW = () => {
  const l = new Plan({ name: 'The window', sky: 'morning', tune: { 0: 1.117, 3: 1.054 }, fit: true }), p = l.pillar(27, { sink: 5, h: 28, dir: -1 }), q = l.pillar(62, { sink: 4, h: 30, win: 2, top: 2.4 });
  l.aside(p, -1, 1, { w: 9, run: 5 }).under(p, 2, { w: 14 }).under(q, 1, { w: 11 }).aside(q, 1, 2, { w: 13, run: 8 });
  return l.hall(3, 32, 86).falcon(90, 3).sun(27).done();
};
const ROPE = () => {
  const l = new Plan({ name: 'Dry rope', sky: 'afternoon', tune: { 0: 1.053, 2: 1.015 }, fit: true }), p = l.pillar(28, { sink: 6, h: 31, dir: -1 }), q = l.pillar(66, { k: 4, sink: 0, h: 18, dir: 1, hang: true, drop: 1, top: 2.4 });
  l.rope(p, q, 'dry').aside(p, -1, 2, { w: 13, run: 8 }).under(p, 1, { w: 11 }).aside(p, 1, 4, { w: 17, run: 13 });
  return l.hall(1, 33, 68).hall(5, 33, 61).mirror(66, stop(0), 1).hall(0, 61, 86).falcon(90, 0, { up: 5 }).sun(28).done();
};
const TWINS = () => {
  const l = new Plan({ name: 'Two falcons', sky: 'dawn', tune: { 1: 1.25 }, fit: true }), p = l.pillar(36, { sink: 5, h: 26, dir: 1 }), q = l.pillar(64, { sink: 5, h: 26, dir: -1 });
  l.aside(p, -1, 1, { w: 9, run: 5 }).between(p, q, 2, { w: 12 }).aside(q, 1, 4, { w: 17, run: 12 });
  return l.hall(3, 14, 31).falcon(9, 3).hall(4, 69, 86).falcon(91, 4, { face: 1 }).sun(36).sun(64).done();
};
const CRYSTAL = () => {
  const l = new Plan({ name: 'Rock crystal', sky: 'noon', tune: { 1: 1.044, 4: 1.101 }, fit: true }), p = l.pillar(22, { sink: 4, h: 28, dir: -1 }), q = l.pillar(66, { k: 3, sink: 3, h: 26, top: 6 });
  l.under(p, 1, { w: 11 }).aside(p, 1, 2, { w: 13, run: 9 }).under(q, 1, { w: 11 }).aside(q, 1, 2, { w: 13, run: 9 }).aside(q, -1, 1, { w: 9, run: 5 });
  return l.hall(1, 27, 86).mirror(46, stop(1), -1, { glass: true }).duct(46, stop(1), stop(5) + 2.5).mirror(46, stop(5), -1).hall(5, 43.5, 86).falcon(90, 1, { up: 5 }).falcon(90, 5, { up: 5 }).sun(22).done();
};

// The rest was searched for by tools/find.mjs and measured out in real sand by tools/choose.mjs.
const played = c => () => { const l = new Plan({ name: c.name, sky: c.sky, tune: c.tune, fit: true }); SHAPES[c.shape](l, n => c.pick[n]); if (c.flip) l.flip(); return l.done(); };
const book = (name, about, ...tombs) => ({ name, about, tombs: tombs.flat() });
const from = k => FOUND[k].map(c => Object.assign(played(c), { info: c }));

const BOOKS = [
  book('The valley', 'Sand, light, wax and rope.', VALLEY),
  book('The quarry', 'Doors halfway up a shaft, and pillars that shut them.', DOOR, from('quarry')),
  book('The granaries', 'Stores of sand that fill a room before you do.', GRANARY, from('granary')),
  book('Crossroads', 'Nothing new. Everything so far, together.', from('mix0')),
  book('The needle', 'Pillars with a window in them.', WINDOW, from('window')),
  book('Dry rope', 'Flax burns in the light, and what hung from it falls.', ROPE, from('rope')),
  book('The caravan', 'Nothing new. Windows, stores, doors, wax and rope.', from('mix1')),
  book('Two falcons', 'Both must see the sun at the same time.', TWINS, from('twin'), CRYSTAL, from('cross')),
  book('The royal tombs', 'The last and the hardest.', from('last')),
];
export const LEVELS = BOOKS.flatMap(b => b.tombs), CHAPTERS = BOOKS.map(b => ({ name: b.name, about: b.about, n: b.tombs.length })), NAMES = LEVELS.map(f => f.info?.name || f().name);

export const LINES = NAMES.map((_, i) => LEVELS[i].info?.line);
[
  'Tap the clay seal. The sand runs out, the pillar sinks, and the mirror goes with it.',
  'Strokes under a room: how many marks of sand it holds. The falcon waits four marks down.',
  'Light melts wax, but it needs a moment. The mirror has to come to rest in front of it.',
  'Two pillars, one room between them. Whoever fills it first keeps it.',
  'A pillar on its ledge can sink no further. Mind what it leaves behind.',
  'The mirror on the blue foot turns. Tap it.',
  'What goes down on one end of a rope comes up on the other.',
  'Sand buries mirrors.',
  'One seal. The light does the rest, if you point it well.',
  'Each pillar holds the key to the other.',
  'Something borrowed.',
  'Three pillars and the moon.',
].forEach((t, i) => { LINES[i] = t; });
for (const [f, t] of [[DOOR, 'A pillar that has sunk past a door stands in front of it. Nothing gets out there any more.'], [GRANARY, 'The store above the room holds sand of its own. What it pours in, your pillar no longer can.'], [WINDOW, 'Light goes through a pillar if the window is at the right height.'], [ROPE, 'Dry flax burns in the light, once the mirror has come to rest. The chain does not.'], [TWINS, 'Both falcons have to see the sun at the same moment.'], [CRYSTAL, 'Rock crystal lets half of the light through and turns the other half.']]) LINES[LEVELS.indexOf(f)] = t;

const SAID = ['The sun is in.', 'Four marks, to the grain.', 'Wax first, then the falcon.', 'Good neighbours.', 'Just enough left.', 'Well turned.', 'They met halfway.', 'Dry feet.', 'One tap was all it took.', 'They understood each other.', 'All debts paid.', 'Akhet: the place where the sun comes up.'];
const MORE = ['Measured well.', 'Not a grain too many.', 'The falcon blinks.', 'In that order, and no other.', 'Light, at last.', 'It was dark in there for a while.', 'The sand has spoken.', 'As the builders meant it.', 'That one kept its secret long enough.', 'Nothing left to chance.', 'Stone by stone.', 'A clean line.', 'The sun knows the way now.'];
export const WON = NAMES.map((_, i) => SAID[i] || MORE[i * 5 % MORE.length]);
