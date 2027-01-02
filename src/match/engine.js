/* The flow of a match: turns, shots, goals and the end. */
import {
  FW,
  FH,
  GD,
  BR,
  ML,
  MR,
  applyPhys,
  FORMS,
  REACH,
  inBox,
  makeWorld,
  resetPositions,
  startLog,
} from '../physics.js';
import { ruleSet } from '../rules.js';
import { featText, rateGoal } from '../scoring.js';
import { cs } from '../settings.js';
import { SFX, vib } from '../sound.js';
import { cv, showPitch } from './camera.js';
import { M, setM, applyControls } from './state.js';
import { creditTouch, analyzeTurn, floatAt } from './defence.js';
import { w8 } from './replay-data.js';
import { dev } from '../dev.js';

export function startMatch(o) {
  const rules = o.rules || ruleSet();
  applyPhys(rules);
  const w = makeWorld();
  const fm = {
    f: rules.form === 'random' ? Math.floor(Math.random() * FORMS.length) : rules.form,
    mx: Math.random() < 0.5,
  };
  resetPositions(w, fm);
  for (let i = 0; i < 4; i++) w.b[i].reach = REACH[o.klevels[i] || 0];
  applyControls();
  setM(
    Object.assign(o, {
      w,
      fm,
      score: [0, 0],
      turn: o.kick != null ? o.kick : Math.random() < 0.5 ? 0 : 1,
      phase: 'aim',
      drag: null,
      goals: [],
      shots: [0, 0, 0, 0],
      touches: [0, 0, 0, 0],
      st: [0, 1, 2, 3].map(() => ({ sv: 0, bl: 0, onT: 0 })),
      fl: [],
      banner: null,
      t: 0,
      moveT: 0,
      botT: 0,
      botShot: null,
      pred: null,
      turnNo: 0,
      over: false,
      spin: 0,
      hist: [],
      rp: null,
      target: o.target || 3,
      plays: o.plays || 1, // shots in a row before the turn passes
      left: o.plays || 1,
      spell: 1, // counts the times a team has had the turn
      stopped: null, // the last save or block, for counter-attacks in skill matches
    }),
  );
  showPitch();
  beginTurn();
}
// after a shot that did not score: the same team again if it has plays left, else the other one
export function nextPlay() {
  if (--M.left <= 0) passTurn(1 - M.turn);
  beginTurn();
}
function passTurn(team) {
  M.turn = team;
  M.left = M.plays;
  M.spell++;
}
export function beginTurn() {
  M.phase = M.turn === 0 && !dev.auto ? 'aim' : 'bot';
  M.think = M.turn === 1 && !dev.auto ? cs('think') : 1;
  M.w.turnNo = ++M.turnNo;
  M.botT = 0;
  M.botShot = null;
  const B = M.w.b[8],
    mg = BR + 4;
  if (B.x < mg) B.x = mg;
  if (B.x > FW - mg) B.x = FW - mg;
  if (!(B.x > ML && B.x < MR)) {
    if (B.y < mg) B.y = mg;
    if (B.y > FH - mg) B.y = FH - mg;
  }
  M.boxStart = inBox(B.x, B.y, 0) ? 0 : inBox(B.x, B.y, 1) ? 1 : -1;
  M.tn = M.w.touches.length;
  M.live = new Set();
  M.clr = false;
}
export function fire(k, vx, vy) {
  const p = M.w.b[k];
  p.vx = vx;
  p.vy = vy;
  M.w.shooter = { team: p.team, i: p.i };
  if (M.skillMatch) startLog(M.w, k);
  M.phase = 'moving';
  M.moveT = 0;
  M.drag = null;
  M.pred = null;
  if (p.team === 0) M.shots[p.i]++;
  SFX.kick();
  if (p.team === 0 && !M.rp) vib(12, 'shot');
  M.hist.push({ s: p.ball ? null : w8(M.w), k, vx, vy });
  while (M.hist.length > cs('rpn')) M.hist.shift();
}
export function onGoal() {
  const w = M.w,
    team = w.goal === 1 ? 0 : 1;
  const counter = !!M.stopped && M.stopped.team === team && M.stopped.spell === M.spell - 1;
  creditTouch();
  analyzeTurn(team);
  const T = w.touches,
    TT = T.filter((t) => t.turn === w.turnNo),
    last = T[T.length - 1],
    sh = w.shooter;
  let g = { t: team, p: 0, og: false };
  if (last && last.team === team) g.p = last.i;
  else if (sh && sh.team === team)
    g.p = sh.i; // deflected in off an opponent: still the shooter's goal
  else if (sh) {
    g.p = sh.i;
    g.og = true;
  } // own goal only for the player who took the shot
  else if (last) {
    g.p = last.i;
    g.og = true;
  }
  if (M.skillMatch && sh.team !== team) g = { t: team, p: sh.i, og: true };
  if (!g.og) {
    const st = TT.filter((t) => t.team === team && t.i === g.p).pop();
    if (st && (team === 0 ? st.py > FH / 2 : st.py < FH / 2)) g.long = true;
  }
  if (M.skillMatch) {
    const { pts, feats } = rateGoal(w, w.shooter.team * 4 + w.shooter.i, team, counter, M.left - 1);
    g.pts = pts;
    g.feats = feats.map((f) => f.f);
    // long range means the same as the bonus here: where the ball was, not the player
    delete g.long;
    if (g.feats.includes('long') || g.feats.includes('area')) g.long = true;
    M.feats = feats;
    for (const f of feats) floatAt(w.log[f.at].x, w.log[f.at].y, featText(f));
  }
  M.score[g.pts < 0 ? 1 - team : team] += g.pts || 1;
  M.goals.push(g);
  M.lastTeam = team;
  // ours, and in skill matches theirs too when they earn a bonus
  if ((team === 0 || g.pts > 1) && !g.og && M.hist.length && cs('replay'))
    M.repData = { turns: M.hist.slice(), gi: M.goals.length - 1, reach: M.w.b.slice(0, 4).map((o) => o.reach) };
  const B = w.b[8];
  if (team === 0) B.vy = Math.min(B.vy, -150);
  else B.vy = Math.max(B.vy, 150);
  M.spin = 16;
  const nm = g.og
    ? `Own goal · ${M.names[1 - team][g.p] || ''}`
    : M.names[team][g.p]
      ? `#${M.teams[team].labels[g.p]} ${M.names[team][g.p]}${g.long ? ' · from distance!' : ''}`
      : '';
  M.banner = {
    t: 0,
    text: team === 0 ? 'GOAL!' : M.teams[1].name.toUpperCase(),
    sub: team === 0 ? nm : 'score' + (nm ? ' · ' + nm : ''),
    team,
  };
  if (g.pts) {
    if (g.og) Object.assign(M.banner, { text: 'OWN GOAL', team: 1 - team, sub: M.names[1 - team][g.p] });
    M.banner.pts = g.pts;
    M.banner.feats = M.feats.map(featText).join(' · ');
  }
  M.banner.rep = !!M.repData && !dev.auto;
  M.phase = 'goal';
  vib(team === 0 ? [35, 45, 35, 45, 70] : [90], 'goal');
  team === 0 ? SFX.goal() : SFX.concede();
}
export function afterGoal() {
  if (M.score[0] >= M.target || M.score[1] >= M.target) {
    M.over = true;
    const r = { score: M.score.slice(), goals: M.goals, shots: M.shots, touches: M.touches, st: M.st };
    const cb = M.onEnd;
    setM(null);
    cv.style.display = 'none';
    cb(r);
    return;
  }
  // the team that conceded kicks off; after an own goal in a skill match, the other one does, so that an own goal
  // is never a way out of trouble
  const own = M.skillMatch && M.goals[M.goals.length - 1].og;
  const kicks = own ? M.lastTeam : 1 - M.lastTeam;
  resetPositions(M.w, M.fm);
  M.hist = [];
  M.repData = null;
  passTurn(kicks);
  M.stopped = null;
  M.banner = null;
  beginTurn();
}
export function goalStep(w, dt) {
  const B = w.b[8],
    top = w.goal === 1;
  B.x += B.vx * dt;
  B.y += B.vy * dt;
  const sp = Math.hypot(B.vx, B.vy),
    ns = sp * (1 - 2.2 * dt) - 110 * dt;
  if (ns <= 0) {
    B.vx = B.vy = 0;
  } else {
    B.vx *= ns / sp;
    B.vy *= ns / sp;
  }
  if (B.x < ML + BR) {
    B.x = ML + BR;
    B.vx = Math.abs(B.vx) * 0.4;
  }
  if (B.x > MR - BR) {
    B.x = MR - BR;
    B.vx = -Math.abs(B.vx) * 0.4;
  }
  if (top) {
    if (B.y < -GD + BR + 2) {
      B.y = -GD + BR + 2;
      B.vy = Math.abs(B.vy) * 0.3;
    }
    if (B.y > -BR - 1) {
      B.y = -BR - 1;
      B.vy = -Math.abs(B.vy) * 0.3;
    }
  } else {
    if (B.y > FH + GD - BR - 2) {
      B.y = FH + GD - BR - 2;
      B.vy = -Math.abs(B.vy) * 0.3;
    }
    if (B.y < FH + BR + 1) {
      B.y = FH + BR + 1;
      B.vy = Math.abs(B.vy) * 0.3;
    }
  }
  for (const o of w.b) {
    if (o.ball || !(o.vx || o.vy)) continue;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    const k = Math.exp(-7 * dt);
    o.vx *= k;
    o.vy *= k;
    if (Math.hypot(o.vx, o.vy) < 5) o.vx = o.vy = 0;
    o.x = Math.max(o.r, Math.min(FW - o.r, o.x));
    o.y = Math.max(o.r, Math.min(FH - o.r, o.y));
  }
  B.ang = (B.ang || 0) + (M.spin + Math.hypot(B.vx, B.vy) / BR) * dt;
  M.spin *= Math.exp(-1.1 * dt);
}
