// Lets everything come to rest, as the game does between two moves.
export function settle(s) {
  let k = 0, calm = 0;
  while (k++ < 4000 && calm < 4 && !s.won) {
    const h = s.seals.map(q => q.on ? q.heat : 0), hit = s.hit;
    s.step();
    calm = s.still && s.hit <= hit && s.seals.every((q, i) => !q.on || q.heat <= h[i]) ? calm + 1 : 0;
  }
  return k;
}
export const act = (s, a) => a[0] === 'm' ? s.turn(s.mirrors[+a.slice(1)]) : s.open(s.seals[+a]);
