/* The opponent: tries out candidate shots in a copy of the world and picks the best, with skill-dependent error. */
import { FW, FH, PR, BR, GW, MAXV, DT, E_WALL, E_BALLW, cloneWorld, moving, startLog, step } from './physics.js';
import { rateGoal } from './scoring.js';

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
}
// With `tricks` a goal counts for what it is worth in a skill match.
function simEval(w, k, vx, vy, team, tricks, spare) {
  const s = cloneWorld(w);
  s.turnNo = w.turnNo;
  if (tricks) startLog(s, k);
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
    return s.goal === (team === 0 ? 1 : 2) ? 1000 * (tricks ? rateGoal(s, k, team, false, spare).pts : 1) : -2000;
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
// where to aim so that something bouncing off a side wall ends up at x, allowing for the speed lost in the bounce
function offWall(from, x, r, bounce) {
  const right = Math.random() < 0.5,
    near = right ? FW - r - from : from - r,
    far = right ? FW - r - x : x - r;
  return from + (right ? 1 : -1) * (near + far / bounce);
}
export function aiChoose(w, team, skill, skillMatch, spare = 0) {
  const tricks = skillMatch && skill > 0.25; // easy opponents do not know what a goal is worth
  const ball = w.b[8];
  const cands = [];
  const nAim = Math.round(2 + skill * 6),
    nRand = Math.round(1 + skill * 3),
    nTrick = tricks ? Math.round(1 + skill * 2) : 0;
  const tgY = team === 1 ? FH + 20 : -20;
  for (let i = 0; i < 4; i++) {
    const k = team * 4 + i,
      p = w.b[k];
    // in skill matches, also shots with the ball or the player off a side wall
    for (let a = 0; a < nAim + nTrick * 2; a++) {
      const trick = a < nAim ? null : a < nAim + nTrick ? 'ball' : 'run';
      let tx = FW / 2 + (Math.random() - 0.5) * GW * 0.7;
      if (trick === 'ball') tx = offWall(ball.x, tx, BR, E_BALLW);
      let dx = tx - ball.x,
        dy = tgY - ball.y,
        d = Math.hypot(dx, dy);
      dx /= d;
      dy /= d;
      const gx = ball.x - dx * (PR + BR - 1),
        gy = ball.y - dy * (PR + BR - 1);
      let ax = (trick === 'run' ? offWall(p.x, gx, PR, E_WALL) : gx) - p.x,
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
  const noise = 0.3 * (1 - skill) + 0.02;
  const inaccurate = (c) => {
    const ang = Math.atan2(c[2], c[1]) + gauss() * noise,
      sp = Math.min(MAXV, Math.hypot(c[1], c[2]) * (1 + gauss() * 0.08 * (1 - skill)));
    return [c[0], Math.cos(ang) * sp, Math.sin(ang) * sp];
  };
  let best = null,
    bs = -1e9;
  for (const c of cands) {
    let sc = simEval(w, c[0], c[1], c[2], team, tricks, spare) + Math.random() * 4;
    // a trick is only worth trying if it can survive this player's aim
    if (tricks && sc > 1000) {
      let sum = sc;
      for (let i = 0; i < 4; i++) sum += simEval(w, ...inaccurate(c), team, true, spare);
      sc = sum / 5;
    }
    if (sc > bs) {
      bs = sc;
      best = c;
    }
  }
  if (!best) best = [team * 4 + 3, 0, team === 1 ? 600 : -600];
  const [k, vx, vy] = inaccurate(best);
  return { k, vx, vy };
}
