/* Saves, blocks, clears and shots on target.
   A touch records where the ball was going just before it, so we can tell whether it was heading for goal. */
import { FW, FH, PR, ML, MR, FRIC, inBox } from '../physics.js';
import { cs } from '../settings.js';
import { SFX, vib } from '../sound.js';
import { M } from './state.js';

export function creditTouch() {
  const sh = M.w.shooter;
  if (sh && sh.team === 0 && M.w.touches.some((t) => t.turn === M.w.turnNo && t.team === 0 && t.i === sh.i))
    M.touches[sh.i]++;
}

function reachDist(v) {
  const k = 1.1 * FRIC,
    c = 95 * FRIC;
  return v / k - (c / (k * k)) * Math.log(1 + (k * v) / c);
}
function headed(t, team) {
  const gy = team === 0 ? FH : 0,
    vx = t.bvx,
    vy = t.bvy;
  if (team === 0 ? vy <= 20 : vy >= -20) return false;
  const tt = (gy - t.by) / vy,
    xg = t.bx + vx * tt;
  if (xg < ML - 6 || xg > MR + 6) return false;
  return reachDist(Math.hypot(vx, vy)) > Math.hypot(xg - t.bx, gy - t.by) * 0.85;
}
// a label on the pitch; labels for the same spot are stacked, and kept inside the side walls
export function floatAt(x, y, text) {
  if (!cs('labels')) return;
  x = Math.max(70, Math.min(FW - 70, x));
  y = Math.max(20, Math.min(FH - 10, y));
  while (M.fl.some((f) => Math.abs(f.x - x) < 90 && Math.abs(f.y - f.t * 22 - y) < 15)) y += 15;
  M.fl.push({ x, y, t: 0, text });
}
function floatText(team, i, text) {
  if (!cs('labels')) return;
  const o = M.w.b[team * 4 + i];
  M.fl.push({ x: o.x, y: o.y - PR - 6, t: 0, text });
}
function credit(team, i, kind, label, quiet) {
  if (team === 0) M.st[i][kind]++;
  if (kind !== 'onT' && !quiet) {
    floatText(team, i, label || (kind === 'sv' ? 'SAVE!' : 'BLOCK!'));
    SFX.save();
    if (team === 0) vib([12, 40, 12], 'save');
  }
}
// shows SAVE!/BLOCK! the moment the ball is stopped (the stats are still settled when the turn ends)
export function liveSaves() {
  const w = M.w,
    sh = w.shooter;
  if (!sh) {
    M.tn = w.touches.length;
    return;
  }
  if (M.boxStart === sh.team && !M.clr) {
    const B = w.b[8];
    if (!inBox(B.x, B.y, sh.team)) {
      const f = w.touches.find((t) => t.turn === w.turnNo && t.team === sh.team);
      if (f) {
        M.clr = true;
        floatText(sh.team, f.i, 'CLEAR!');
        SFX.save();
        if (sh.team === 0) vib([12, 40, 12], 'save');
      }
    }
  }
  for (; M.tn < w.touches.length; M.tn++) {
    const t = w.touches[M.tn];
    if (t.turn !== w.turnNo || t.team === sh.team) continue;
    const def = t.team,
      key = def * 4 + t.i;
    if (M.live.has(key)) continue;
    if ((def === 0 ? t.py > FH / 2 : t.py < FH / 2) && headed(t, def)) {
      M.live.add(key);
      floatText(def, t.i, inBox(t.px, t.py, def) ? 'SAVE!' : 'BLOCK!');
      SFX.save();
      if (def === 0) vib([12, 40, 12], 'save');
    }
  }
}
export function analyzeTurn(scored) {
  const w = M.w,
    sh = w.shooter;
  if (!sh) return;
  const def = 1 - sh.team;
  const T = w.touches.filter((t) => t.turn === w.turnNo);
  let stopped = false;
  const done = new Set();
  if (scored !== sh.team) {
    for (const t of T) {
      if (t.team !== def || done.has(t.i)) continue;
      const half = def === 0 ? t.py > FH / 2 : t.py < FH / 2;
      if (half && headed(t, def)) {
        done.add(t.i);
        stopped = true;
        M.stopped = { team: def, turn: w.turnNo };
        credit(def, t.i, inBox(t.px, t.py, def) ? 'sv' : 'bl', null, M.live.has(def * 4 + t.i));
      }
    }
  }
  if (M.boxStart === sh.team && scored !== def) {
    const f = T.find((t) => t.team === sh.team),
      B = w.b[8];
    if (f && !inBox(B.x, B.y, sh.team)) credit(sh.team, f.i, 'sv', 'CLEAR!', M.clr);
  }
  if (scored === sh.team || stopped) credit(sh.team, sh.i, 'onT');
}
