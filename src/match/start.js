/* Sets up a career match, a quick match or a saved goal to watch. */
import { DT, applyPhys, makeWorld, startLog, step } from '../physics.js';
import { ROUNDS, TEAMS, TM } from '../clubs.js';
import { aimOf, powerOf, keepOf } from '../skills.js';
import { $, esc, rnd, cdist } from '../util.js';
import { QKEY, lsSet, S, Q } from '../store.js';
import { cr, sGet } from '../settings.js';
import { ruleSet } from '../rules.js';
import { rateGoal, scoreAfter, scorer, scoreText } from '../scoring.js';
import { curCup, oppSkill, recordMatch } from '../career.js';
import { app } from '../ui/core.js';
import { showPost } from '../ui/post.js';
import { trickLines } from '../ui/parts.js';
import { setM } from './state.js';
import { showPitch } from './camera.js';
import { startMatch } from './engine.js';
import { decodeRep, repWorld } from './replay-data.js';
import { startReplay } from './replay.js';

export function startCareerMatch() {
  const cup = curCup(),
    o = TM(cup.opps[cup.round]);
  let oc = o.color;
  if (cdist(oc, S.club.color) < 110) oc = o.alt;
  const P = S.club.players;
  startMatch({
    mode: 'career',
    skillMatch: !!S.skill,
    target: S.skill ? S.skill.target : 3,
    plays: S.skill ? S.skill.plays : 1,
    teams: [
      { name: S.club.name, short: S.club.short, color: S.club.color, labels: P.map((p) => p.num) },
      { name: o.name, short: o.short, color: oc, labels: o.pl.map((p) => p[1]) },
    ],
    levels: P.map((p) => (cr('guide') === 'earn' ? aimOf(p.goals) : cr('guide'))),
    plevels: P.map((p) => (cr('powb') ? powerOf(p.touches) : 0)),
    klevels: P.map((p) => (cr('reach') ? keepOf(p.saves) : 0)),
    rules: ruleSet(S.rules),
    kick: cr('kick') === 'me' ? 0 : cr('kick') === 'alt' ? S.matches.length % 2 : null,
    skill: oppSkill(o.id, cup.round, cup.no),
    round: `CUP ${cup.no} · ${ROUNDS[cup.round].toUpperCase()}${S.skill ? ` · FIRST TO ${S.skill.target}` : ''}`,
    names: [P.map((p) => p.name), o.pl.map((p) => p[0])],
    onEnd: (res) => {
      showPost(recordMatch(res));
    },
  });
}
// after a skill match: how every goal earned its points
function pointsList(goals, o) {
  const line = (g) =>
    `<div class="round"><b class="rn">${scorer(g) === 0 ? 'You' : esc(o.short)}</b><span class="sp">${g.og ? 'own goal' : 'goal'}${trickLines(g)}</span><b class="total">${scoreText(g.pts)}</b></div>`;
  return `<div class="card" id="points">${goals.map(line).join('')}</div>`;
}
export function startQuick(d) {
  const o = rnd(TEAMS),
    home = '#ff7a45',
    skillMatch = Q.mode === 'skill',
    target = skillMatch ? sGet('k', 'target') : 3,
    rec = skillMatch ? (Q.skill = Q.skill || { w: 0, l: 0, pf: 0, pa: 0, best: 0 }) : Q;
  let oc = o.color;
  if (cdist(oc, home) < 110) oc = o.alt;
  startMatch({
    mode: 'quick',
    skillMatch,
    target,
    plays: skillMatch ? sGet('k', 'plays') : 1,
    teams: [
      { name: 'You', short: 'YOU', color: home, labels: [1, 2, 3, 4] },
      { name: o.name, short: o.short, color: oc, labels: o.pl.map((p) => p[1]) },
    ],
    levels: (() => {
      const g = ruleSet(Q.rules).guide;
      return [0, 1, 2, 3].map(() => (g === 'earn' ? 0 : g));
    })(),
    plevels: [0, 0, 0, 0],
    klevels: [0, 0, 0, 0],
    skill: [0, 0.15, 0.3, 0.5, 0.75, 0.95][d],
    rules: ruleSet(Q.rules),
    kick: (() => {
      const k = ruleSet(Q.rules).kick;
      return k === 'me' ? 0 : k === 'alt' ? (rec.w + rec.l) % 2 : null;
    })(),
    round: `${skillMatch ? 'SKILL' : 'QUICK'} MATCH · ${['', 'EASY', '', 'MEDIUM', '', 'HARD'][d]}${skillMatch ? ` · FIRST TO ${target}` : ''}`,
    names: [['', '', '', ''], o.pl.map((p) => p[0])],
    onEnd: (res) => {
      const w = res.score[0] > res.score[1];
      if (w) rec.w++;
      else rec.l++;
      if (skillMatch) {
        rec.pf += res.score[0];
        rec.pa += res.score[1];
        rec.best = Math.max(rec.best, ...res.goals.map((g) => (g.t === 0 && !g.og ? g.pts : 0)));
      } else {
        Q.gf += res.score[0];
        Q.ga += res.score[1];
      }
      lsSet(QKEY, Q);
      app.innerHTML = `<div class="wrap" style="padding-top:60px"><div class="center" style="font-size:34px;font-weight:900;color:${w ? 'var(--acc)' : '#fff'}">${w ? 'YOU WIN!' : esc(o.name.toUpperCase()) + ' WIN'}</div><div class="row" style="justify-content:center;margin:16px 0;color:#fff"><span class="big">${scoreText(res.score[0])} – ${scoreText(res.score[1])}</span></div>${skillMatch ? pointsList(res.goals, o) : ''}<button class="btn pri" data-a="qplay" data-d="${d}">Play again</button><button class="btn" data-a="home">Menu</button></div>`;
      $('#cv').style.display = 'none';
      $('#mbtn').style.display = 'none';
      app.style.display = 'block';
    },
  });
}
// where each trick of a saved goal happens: play the shot once more and rate it
function featsAgain(g, D) {
  const shot = D.turns[D.turns.length - 1],
    w = repWorld(shot, D.reach);
  startLog(w, shot.k);
  for (let i = 0; i < 3000 && !w.goal; i++) step(w, DT);
  return w.goal === 1
    ? rateGoal(
        w,
        shot.k,
        0,
        g.feats.includes('counter'),
        g.feats.includes('spare2') ? 2 : +g.feats.includes('spare'),
      ).feats.filter((f) => g.feats.includes(f.f))
    : [];
}
export function playSaved(mid, gi) {
  const m = S.matches[mid - 1],
    g = m && m.goals[gi];
  if (!g || !g.rep) return;
  const o = TM(m.opp);
  let oc = o.color;
  if (cdist(oc, S.club.color) < 110) oc = o.alt;
  const P = S.club.players;
  const D = decodeRep(g.rep);
  applyPhys(ruleSet(S.rules));
  setM({
    mode: 'view',
    teams: [
      { name: S.club.name, short: S.club.short, color: S.club.color, labels: P.map((p) => p.num) },
      { name: o.name, short: o.short, color: oc, labels: o.pl.map((p) => p[1]) },
    ],
    names: [P.map((p) => p.name), o.pl.map((p) => p[0])],
    levels: [0, 0, 0, 0],
    plevels: [0, 0, 0, 0],
    round: `${P[g.p].name.toUpperCase()} · CUP ${m.cup} ${ROUNDS[m.round].toUpperCase()}`,
    w: makeWorld(),
    skillMatch: !!g.pts,
    goals: m.goals,
    feats: g.pts ? featsAgain(g, D) : null,
    score: scoreAfter(m.goals, gi + 1),
    turn: 0,
    phase: 'replay',
    drag: null,
    fl: [],
    banner: null,
    t: 0,
    spin: 0,
    hist: [],
    rp: null,
    repData: { turns: D.turns, reach: D.reach, gi },
  });
  showPitch();
  startReplay(true);
}
