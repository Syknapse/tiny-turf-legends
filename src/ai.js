/* The opponent: tries out candidate shots in a copy of the world and picks the best, with skill-dependent error. */
import { FW, FH, PR, BR, GW, MAXV, DT, cloneWorld, moving, step } from './physics.js';

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
}
function simEval(w, k, vx, vy, team) {
  const s = cloneWorld(w);
  s.turnNo = w.turnNo;
  s.b[k].vx = vx;
  s.b[k].vy = vy;
  const ball = s.b[8],
    by0 = ball.y;
  for (let st = 0; st < 1100; st++) {
    step(s, DT);
    if (s.goal || !moving(s)) break;
  }
  const atkGoalY = team === 1 ? FH : 0,
    ownY = team === 1 ? 0 : FH;
  if (s.goal) {
    return s.goal === (team === 0 ? 1 : 2) ? 1000 : -2000;
  }
  let sc = 0;
  const prog = team === 1 ? ball.y - by0 : by0 - ball.y;
  sc += prog * 0.6;
  if (s.touches.some((t) => t.turn === s.turnNo && t.team === team)) sc += 25;
  const dOwn = Math.abs(ball.y - ownY),
    dAtk = Math.hypot(ball.x - FW / 2, ball.y - atkGoalY);
  sc += Math.max(0, 180 - dAtk) * 0.4;
  if (dOwn < 140) sc -= (140 - dOwn) * 1.2;
  const gk = s.b[team * 4];
  sc -= Math.hypot(gk.x - FW / 2, gk.y - (team === 1 ? 40 : FH - 40)) * 0.08;
  return sc;
}
export function aiChoose(w, team, skill) {
  const ball = w.b[8];
  const cands = [];
  const nAim = Math.round(2 + skill * 6),
    nRand = Math.round(1 + skill * 3);
  const tgY = team === 1 ? FH + 20 : -20;
  for (let i = 0; i < 4; i++) {
    const k = team * 4 + i,
      p = w.b[k];
    for (let a = 0; a < nAim; a++) {
      const tx = FW / 2 + (Math.random() - 0.5) * GW * 0.7;
      let dx = tx - ball.x,
        dy = tgY - ball.y,
        d = Math.hypot(dx, dy);
      dx /= d;
      dy /= d;
      const gx = ball.x - dx * (PR + BR - 1),
        gy = ball.y - dy * (PR + BR - 1);
      let ax = gx - p.x,
        ay = gy - p.y,
        ad = Math.hypot(ax, ay);
      if (ad < 1) continue;
      const pw = 0.5 + Math.random() * 0.5;
      cands.push([k, (ax / ad) * pw * MAXV, (ay / ad) * pw * MAXV]);
    }
    for (let a = 0; a < nRand; a++) {
      const an = Math.random() * Math.PI * 2,
        pw = 0.3 + Math.random() * 0.7;
      cands.push([k, Math.cos(an) * pw * MAXV, Math.sin(an) * pw * MAXV]);
    }
  }
  let best = null,
    bs = -1e9;
  for (const c of cands) {
    const sc = simEval(w, c[0], c[1], c[2], team) + Math.random() * 4;
    if (sc > bs) {
      bs = sc;
      best = c;
    }
  }
  if (!best) best = [team * 4 + 3, 0, team === 1 ? 600 : -600];
  const noise = 0.3 * (1 - skill) + 0.02;
  const ang = Math.atan2(best[2], best[1]) + gauss() * noise,
    sp = Math.min(MAXV, Math.hypot(best[1], best[2]) * (1 + gauss() * 0.08 * (1 - skill)));
  return { k: best[0], vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
}
