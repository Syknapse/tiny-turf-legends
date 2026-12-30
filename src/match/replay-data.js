/* What a replay is made of. It is re-simulated, not recorded: for each shot we keep where everything stood and the shot itself. */
import { DT, makeWorld, moving, step } from '../physics.js';

export function w8(w) {
  return w.b.map((o) => [o.x, o.y]);
}
const rnd2 = (v, d) => {
  const f = Math.pow(10, d);
  return Math.round(v * f) / f;
};
export function encodeRep(R) {
  for (const d of [1, 2, 4, null]) {
    const t = R.turns.map((x) => [
      x.k,
      ...[x.vx, x.vy].map((v) => (d == null ? v : rnd2(v, d))),
      ...x.s.flat().map((v) => (d == null ? v : rnd2(v, d))),
    ]);
    const e = { t };
    if (R.reach.some((r) => r)) e.r = R.reach;
    const D = decodeRep(e),
      L = D.turns[D.turns.length - 1],
      w = repWorld(L, D.reach);
    for (let i = 0; i < 3000 && !w.goal && moving(w); i++) step(w, DT);
    if (w.goal === 1) return e;
  }
  return null;
}
export function decodeRep(e) {
  return {
    turns: e.t.map((a) => ({
      k: a[0],
      vx: a[1],
      vy: a[2],
      s: Array.from({ length: 9 }, (_, i) => [a[3 + i * 2], a[4 + i * 2]]),
    })),
    reach: e.r || [0, 0, 0, 0],
  };
}
export function repWorld(T, reach) {
  const w = makeWorld();
  w.real = false;
  w.b.forEach((o, i) => {
    o.x = T.s[i][0];
    o.y = T.s[i][1];
  });
  for (let i = 0; i < 4; i++) w.b[i].reach = reach[i] || 0;
  w.turnNo = 1;
  w.b[T.k].vx = T.vx;
  w.b[T.k].vy = T.vy;
  w.shooter = { team: w.b[T.k].team, i: w.b[T.k].i };
  return w;
}
