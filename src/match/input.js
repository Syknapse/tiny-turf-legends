/* Fingers on the pitch. */
import { PR, MAXV, powMult } from '../physics.js';
import { $ } from '../util.js';
import { cs } from '../settings.js';
import { go } from '../ui/core.js';
import { cv, view, shotFromDrag } from './camera.js';
import { M, setM, MIN_FRAC } from './state.js';
import { fire } from './engine.js';
import { closeViewer } from './replay.js';

function toField(e) {
  const V = view();
  return [(e.clientX - V.ox) / V.s, (e.clientY - V.oy) / V.s];
}
cv.addEventListener('pointerdown', (e) => {
  if (!M || M.phase !== 'aim' || M.turn !== 0 || M.drag) return;
  const [x, y] = toField(e);
  let best = -1,
    bd = PR * 2.4;
  for (let i = 0; i < 4; i++) {
    const p = M.w.b[i],
      d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (best < 0) return;
  cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
  M.drag = { k: best, sx: e.clientX, sy: e.clientY, pid: e.pointerId, dirty: true, t0: performance.now() };
  e.preventDefault();
});
cv.addEventListener('pointermove', (e) => {
  if (!M || !M.drag || e.pointerId !== M.drag.pid) return;
  M.drag.sx = e.clientX;
  M.drag.sy = e.clientY;
  M.drag.dirty = true;
  e.preventDefault();
});
function endDrag(e, cancel) {
  if (!M || !M.drag || e.pointerId !== M.drag.pid) return;
  const d = M.drag;
  const sh = shotFromDrag(d);
  M.drag = null;
  M.pred = null;
  const held = performance.now() - d.t0;
  if (cancel || sh.frac < MIN_FRAC || held < cs('hold')) return; // tiny touches and quick taps never shoot
  const v = sh.power * MAXV * powMult(M.plevels[d.k]);
  fire(d.k, sh.dx * v, sh.dy * v);
}
cv.addEventListener('pointerup', (e) => endDrag(e, false));
cv.addEventListener('pointercancel', (e) => endDrag(e, true));
$('#mbtn').addEventListener('click', () => {
  if (!M) return;
  if (M.mode === 'view') {
    closeViewer();
    return;
  }
  const d = document.createElement('div');
  d.className = 'modal';
  d.style.alignItems = 'center';
  d.innerHTML = `<div class="sheet" style="border-radius:20px;margin:16px"><h3>Leave this match?</h3><div class="muted small">${M.mode === 'career' ? 'The match will not count. You can replay it from the club screen.' : 'The match will be abandoned.'}</div><button class="btn red" data-x="leave">Leave match</button><button class="btn" data-x="stay">Keep playing</button></div>`;
  d.addEventListener('click', (e) => {
    const x = e.target.dataset.x;
    if (x === 'leave') {
      const mode = M.mode;
      setM(null);
      d.remove();
      go(mode === 'career' ? 'hub' : 'home');
    } else if (x === 'stay' || e.target === d) d.remove();
  });
  document.body.appendChild(d);
});
