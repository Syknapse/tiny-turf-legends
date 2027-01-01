/* Starts the game and runs it frame by frame. */
import { BR, DT, applyPhys, FORMS, makeWorld, resetPositions, moving, step, predict } from './physics.js';
import { aiChoose } from './ai.js';
import { $ } from './util.js';
import { TEAMS } from './clubs.js';
import { S } from './store.js';
import { ruleSet } from './rules.js';
import { cs } from './settings.js';
import { hitSound, vib } from './sound.js';
import { tie, blockWinner, startCup, recordMatch } from './career.js';
import { ui, go, render } from './ui/core.js';
import { M } from './match/state.js';
import { camTick } from './match/camera.js';
import { beginTurn, fire, onGoal, afterGoal, goalStep } from './match/engine.js';
import { creditTouch, liveSaves, analyzeTurn } from './match/defence.js';
import { encodeRep, decodeRep } from './match/replay-data.js';
import { startReplay, rpTick } from './match/replay.js';
import { draw } from './match/draw.js';
import { dev } from './dev.js';
import './ui/home.js';
import './ui/hub.js';
import './ui/settings-screens.js';
import './ui/post.js';
import './ui/events.js';
import './match/input.js';

function tick(dt) {
  if (!M) return;
  M.t += dt;
  const w = M.w;
  camTick(dt);
  for (const f of M.fl) f.t += dt;
  M.fl = M.fl.filter((f) => f.t < 1.1);
  const sp = dev.speed;
  if (M.phase === 'moving') {
    M.acc = (M.acc || 0) + dt * sp;
    let n = 0;
    while (M.acc >= DT && n < 400) {
      step(w, DT);
      M.acc -= DT;
      n++;
      if (w.goal) break;
    }
    liveSaves();
    if (hitSound(w.hit) && w.hit > 550) vib(Math.min(18, Math.round(w.hit / 45)), 'hit');
    w.hit = 0;
    M.moveT += dt * sp;
    {
      const B = w.b[8];
      B.ang = (B.ang || 0) + (Math.hypot(B.vx, B.vy) / BR) * dt * sp;
    }
    if (w.goal) {
      onGoal();
      return;
    }
    if (!moving(w) || M.moveT > 9) {
      for (const o of w.b) {
        o.vx = o.vy = 0;
      }
      M.acc = 0;
      creditTouch();
      analyzeTurn(-1);
      M.turn = 1 - M.turn;
      beginTurn();
    }
  } else if (M.phase === 'bot') {
    M.botT += dt * sp;
    if (!M.botShot && M.botT > 0.45 * M.think) {
      const sk = M.turn === 1 ? M.skill : dev.mySkill;
      M.botShot = aiChoose(w, M.turn, sk, M.skillMatch);
    }
    if (M.botShot && M.botT > 1.1 * M.think) {
      const b = M.botShot;
      fire(b.k, b.vx, b.vy);
    }
  } else if (M.phase === 'goal') {
    const gd = dt * sp;
    M.banner.t += gd;
    goalStep(w, gd);
    if (M.banner.rep) {
      if (M.banner.t > cs('banner') - 0.1 + cs('rpbanner')) startReplay();
    } else if (M.banner.t > cs('banner')) afterGoal();
  } else if (M.phase === 'replay') {
    rpTick(dt);
  }
}
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  try {
    tick(dt);
    draw();
  } catch (e) {
    console.error(e);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.FCback = function () {
  const ms = document.querySelectorAll('.modal');
  if (ms.length) {
    ms[ms.length - 1].remove();
    return true;
  }
  if (M) {
    $('#mbtn').click();
    return true;
  }
  if (ui.scr === 'home') return false;
  if (ui.scr === 'post') {
    go('hub');
    return true;
  }
  if (ui.scr === 'page') {
    go(ui.p === 'newrules' ? 'newcareer' : 'settings');
    return true;
  }
  go(ui.scr === 'hub' || !S ? 'home' : ['quick', 'settings', 'newcareer'].includes(ui.scr) ? 'home' : 'hub');
  return true;
};
Object.defineProperties(dev, { S: { get: () => S }, M: { get: () => M } });
window.FC = Object.assign(dev, {
  recordMatch,
  startCup,
  fire,
  applyPhys,
  ruleSet,
  encodeRep,
  decodeRep,
  step,
  predict,
  aiChoose,
  makeWorld,
  resetPositions,
  FORMS,
  TEAMS,
  blockWinner,
  tie,
});
render();
