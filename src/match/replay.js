/* Playing a replay, and its buttons. */
import { BR, DT, moving, startLog, step } from '../physics.js';
import { breakdown, featText } from '../scoring.js';
import { esc, toast } from '../util.js';
import { cs } from '../settings.js';
import { SFX, hitSound, vib } from '../sound.js';
import { go } from '../ui/core.js';
import { M, setM } from './state.js';
import { afterGoal, goalStep } from './engine.js';
import { floatAt } from './defence.js';
import { encodeRep, repWorld } from './replay-data.js';

function rpLoad(R) {
  const T = R.turns[R.i];
  R.w = repWorld(T, R.reach);
  R.ph = 'move';
  R.t = 0;
  R.acc = 0;
  // skill matches: show what earned the points, as it happens
  if (M.skillMatch && R.i === R.turns.length - 1) {
    startLog(R.w, T.k);
    R.feats = M.feats.slice();
  }
  SFX.kick();
}
export function startReplay(view) {
  const D = M.repData;
  M.repData = null;
  M.banner = null;
  M.phase = 'replay';
  M.fl = [];
  M.rp = { turns: D.turns, reach: D.reach, gi: D.gi, i: 0, slow: false, view: !!view };
  rpLoad(M.rp);
  rpBar(view ? 'view' : 'play');
}
export function rpTick(dt) {
  const R = M.rp;
  if (!R || R.ph === 'done') return;
  if (R.ph === 'hold') {
    R.t += dt;
    if (R.t > (M.skillMatch ? 2.5 : 0.6)) endReplay();
    return;
  }
  const e = dt * (R.slow ? cs('rp2') : cs('rp1')),
    w = R.w;
  R.t += e;
  if (R.ph === 'move') {
    R.acc += e;
    let n = 0;
    while (R.acc >= DT && n < 400) {
      step(w, DT);
      R.acc -= DT;
      n++;
      if (w.goal) break;
    }
    while (w.log && R.feats.length && R.feats[0].at < w.log.length) {
      const f = R.feats.shift(),
        e = w.log[f.at];
      floatAt(e.x, e.y, featText(f));
    }
    hitSound(w.hit);
    w.hit = 0;
    const B = w.b[8];
    B.ang = (B.ang || 0) + (Math.hypot(B.vx, B.vy) / BR) * e;
    if (w.goal) {
      const top = w.goal === 1;
      if (top) B.vy = Math.min(B.vy, -150);
      else B.vy = Math.max(B.vy, 150);
      M.spin = 16;
      R.ph = 'net';
      R.t = 0;
      if (!R.slow) top ? SFX.goal() : SFX.concede();
      else SFX.slowGoal();
      return;
    }
    if (!moving(w) || R.t > 9) {
      if (R.i < R.turns.length - 1) {
        R.i++;
        rpLoad(R);
      } else rpNext(R);
    }
  } else if (R.ph === 'net') {
    goalStep(w, e);
    if (R.t > (R.slow ? 0.65 : 0.7) * (R.slow ? cs('rp2') / 0.4 : cs('rp1') / 0.6)) rpNext(R);
  }
}
function rpNext(R) {
  if (!R.slow && cs('rpslow')) {
    R.slow = true;
    R.i = R.turns.length - 1;
    rpLoad(R);
  } else if (!R.view && cs('rpend') === 'auto') {
    R.ph = 'hold';
    R.t = 0;
    rpBar('hold');
  } else {
    R.ph = 'done';
    rpBar(R.view ? 'viewdone' : 'done');
  }
}
function endReplay() {
  if (!M || !M.rp) return;
  const v = M.rp.view;
  M.rp = null;
  rpBar(null);
  if (v) return;
  afterGoal();
}
function saveReplay() {
  const R = M && M.rp;
  if (!R || M.mode !== 'career') return;
  const e = encodeRep(R);
  if (!e) {
    toast('Sorry, this goal could not be saved');
    return;
  }
  M.goals[R.gi].rep = e;
  vib(12);
  R.saved = true;
  rpBar(['done', 'hold'].includes(R.ph) ? R.ph : 'play');
  toast('Goal saved: it will be in your story after the match');
}
// skill matches: once the replay is over, how the goal earned its points
function goalSummary(g) {
  const line = (name, pts) => `<div class="row"><span class="sp">${name}</span><b>${pts}</b></div>`;
  return `<div id="rpsum"><div class="hl">${esc(M.names[g.t][g.p] || M.teams[g.t].name)}</div>${line('goal', 1)}${breakdown(
    g,
  )
    .map((b) => line(b.name, b.pts))
    .join('')}<div class="row sum"><span class="sp">total</span><b class="total">${g.pts}</b></div></div>`;
}
let RPB = null;
function rpBar(mode) {
  if (!RPB) {
    RPB = document.createElement('div');
    RPB.id = 'rpbar';
    document.body.appendChild(RPB);
    RPB.addEventListener('click', (e) => {
      const t = e.target.closest('[data-r]');
      if (!t) return;
      const a = t.dataset.r;
      if (a === 'skip') endReplay();
      else if (a === 'save') saveReplay();
      else if (a === 'close') closeViewer();
      else if (a === 'again' && M && M.rp) {
        const R = M.rp;
        R.i = 0;
        R.slow = false;
        rpLoad(R);
        rpBar(R.view ? 'view' : 'play');
      }
    });
  }
  if (!mode) {
    RPB.style.display = 'none';
    return;
  }
  RPB.style.display = 'flex';
  const R = M && M.rp,
    canSave = M && M.mode === 'career' && R && !R.view && M.goals[R.gi].t === 0;
  const B = (r, t, c) => `<button class="btn ${c || ''}" data-r="${r}">${t}</button>`;
  const save = canSave ? (R.saved ? B('x', '✓ Saved', 'ghost') : B('save', '💾 Save', 'gold')) : '';
  RPB.innerHTML =
    (M && M.skillMatch && ['done', 'hold', 'viewdone'].includes(mode) ? goalSummary(M.goals[R.gi]) : '') +
    (mode === 'play' || mode === 'hold'
      ? save + B('skip', 'Skip ⏭')
      : mode === 'done'
        ? save + B('again', '↺ Rewatch') + B('skip', 'Continue ▶', 'pri')
        : mode === 'view'
          ? B('close', '✕ Close')
          : B('again', '↺ Rewatch', 'gold') + B('close', '✕ Close'));
}
export function closeViewer() {
  setM(null);
  rpBar(null);
  go('hub');
}
