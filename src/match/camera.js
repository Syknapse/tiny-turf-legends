/* Canvas size, camera and the conversion between screen and pitch. */
import { FW, FH, GD } from '../physics.js';
import { $ } from '../util.js';
import { cs } from '../settings.js';
import { app } from '../ui/core.js';
import { M, PULLPX, POW_CURVE } from './state.js';

export const cv = $('#cv'),
  ctx = cv.getContext('2d');
export let DPR = 1,
  LAY = { s: 1, ox: 0, oy: 0 };
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(innerWidth * DPR);
  cv.height = Math.round(innerHeight * DPR);
  const top = 92,
    bot = 34,
    aw = innerWidth - 12,
    ah = innerHeight - top - bot;
  const s = Math.min(aw / (FW + 20), ah / (FH + 2 * GD + 20));
  LAY = { s, ox: (innerWidth - FW * s) / 2, oy: top + (ah - (FH + 2 * GD) * s) / 2 + GD * s };
}
addEventListener('resize', resize);
let CAM = { z: 1, px: 0, py: 0 };
// swaps the menus for the pitch, with the camera centred
export function showPitch() {
  CAM = { z: 1, px: 0, py: 0 };
  app.style.display = 'none';
  cv.style.display = 'block';
  $('#mbtn').style.display = 'block';
  resize();
}
export function view() {
  const s = LAY.s * CAM.z,
    cx = LAY.ox + (FW / 2) * LAY.s,
    cy = LAY.oy + (FH / 2) * LAY.s;
  return { s, ox: cx - (FW / 2) * s + CAM.px, oy: cy - (FH / 2) * s + CAM.py };
}
export function camTick(dt) {
  const d = M && M.drag;
  let tz = 1;
  if (d && cs('cam')) {
    const E = cs('edge'),
      W = innerWidth,
      H = innerHeight,
      P = pieceScreen(d.k);
    let vx = 0,
      vy = 0;
    if (d.sx < E && d.sx < P[0]) vx = 1;
    else if (d.sx > W - E && d.sx > P[0]) vx = -1;
    if (d.sy < E && d.sy < P[1]) vy = 1;
    else if (d.sy > H - E && d.sy > P[1]) vy = -1;
    if ((vx || vy) && shotFromDrag(d).frac < 1) {
      CAM.px = Math.max(-150, Math.min(150, CAM.px + vx * cs('pan') * dt));
      CAM.py = Math.max(-150, Math.min(150, CAM.py + vy * cs('pan') * dt));
      d.dirty = true;
    }
    if (CAM.px || CAM.py) tz = 0.9;
  } else {
    const k = Math.exp(-10 * dt);
    CAM.px *= k;
    CAM.py *= k;
    if (Math.abs(CAM.px) < 0.3) CAM.px = 0;
    if (Math.abs(CAM.py) < 0.3) CAM.py = 0;
  }
  CAM.z += (tz - CAM.z) * Math.min(1, dt * 8);
  // zoom out just enough that the whole pitch (with goals) stays on screen however far it is panned
  const W = innerWidth,
    H = innerHeight,
    s = LAY.s,
    cx = LAY.ox + (FW / 2) * s,
    cy = LAY.oy + (FH / 2) * s,
    hw = (FW / 2 + 10) * s,
    hh = (FH / 2 + GD + 6) * s,
    m = 4;
  const zx = Math.min((cx + CAM.px - m) / hw, (W - m - cx - CAM.px) / hw),
    zy = Math.min((cy + CAM.py - 60) / hh, (H - m - cy - CAM.py) / hh);
  const zmax = Math.max(0.45, Math.min(zx, zy));
  if (CAM.z > zmax) CAM.z = zmax;
}
function pieceScreen(k) {
  const V = view(),
    o = M.w.b[k];
  return [V.ox + o.x * V.s, V.oy + o.y * V.s];
}
export function shotFromDrag(d) {
  const P = pieceScreen(d.k);
  let dx = P[0] - d.sx,
    dy = P[1] - d.sy,
    l = Math.hypot(dx, dy);
  if (l < 1) return { dx: 0, dy: -1, power: 0, frac: 0, l: 0 };
  const frac = Math.min(1, l / PULLPX);
  return { dx: dx / l, dy: dy / l, power: Math.pow(frac, POW_CURVE), frac, l };
}
