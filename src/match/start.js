/* Sets up a career match, a quick match or a saved goal to watch. */
import { applyPhys, makeWorld } from '../physics.js';
import { ROUNDS, TEAMS, TM } from '../clubs.js';
import { aimOf, powerOf, keepOf } from '../skills.js';
import { $, esc, rnd, cdist } from '../util.js';
import { QKEY, lsSet, S, Q } from '../store.js';
import { cr } from '../settings.js';
import { ruleSet } from '../rules.js';
import { curCup, oppSkill, recordMatch } from '../career.js';
import { app } from '../ui/core.js';
import { showPost } from '../ui/post.js';
import { setM } from './state.js';
import { showPitch } from './camera.js';
import { startMatch } from './engine.js';
import { decodeRep } from './replay-data.js';
import { startReplay } from './replay.js';

export function startCareerMatch() {
  const cup = curCup(),
    o = TM(cup.opps[cup.round]);
  let oc = o.color;
  if (cdist(oc, S.club.color) < 110) oc = o.alt;
  const P = S.club.players;
  startMatch({
    mode: 'career',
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
    round: `CUP ${cup.no} · ${ROUNDS[cup.round].toUpperCase()}`,
    names: [P.map((p) => p.name), o.pl.map((p) => p[0])],
    onEnd: (res) => {
      showPost(recordMatch(res));
    },
  });
}
export function startQuick(d) {
  const o = rnd(TEAMS),
    home = '#ff7a45';
  let oc = o.color;
  if (cdist(oc, home) < 110) oc = o.alt;
  startMatch({
    mode: 'quick',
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
      return k === 'me' ? 0 : k === 'alt' ? (Q.w + Q.l) % 2 : null;
    })(),
    round: `QUICK MATCH · ${['', 'EASY', '', 'MEDIUM', '', 'HARD'][d]}`,
    names: [['', '', '', ''], o.pl.map((p) => p[0])],
    onEnd: (res) => {
      const w = res.score[0] > res.score[1];
      if (w) Q.w++;
      else Q.l++;
      Q.gf += res.score[0];
      Q.ga += res.score[1];
      lsSet(QKEY, Q);
      app.innerHTML = `<div class="wrap" style="padding-top:60px"><div class="center" style="font-size:34px;font-weight:900;color:${w ? 'var(--acc)' : '#fff'}">${w ? 'YOU WIN!' : esc(o.name.toUpperCase()) + ' WIN'}</div><div class="row" style="justify-content:center;margin:16px 0;color:#fff"><span class="big">${res.score[0]} – ${res.score[1]}</span></div><button class="btn pri" data-a="qplay" data-d="${d}">Play again</button><button class="btn" data-a="home">Menu</button></div>`;
      $('#cv').style.display = 'none';
      $('#mbtn').style.display = 'none';
      app.style.display = 'block';
    },
  });
}
export function playSaved(mid, gi) {
  const m = S.matches[mid - 1],
    g = m && m.goals[gi];
  if (!g || !g.rep) return;
  const o = TM(m.opp);
  let oc = o.color;
  if (cdist(oc, S.club.color) < 110) oc = o.alt;
  const P = S.club.players;
  let a = 0,
    b = 0;
  for (let i = 0; i <= gi; i++) m.goals[i].t === 0 ? a++ : b++;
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
    score: [a, b],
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
