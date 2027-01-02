// Game logic without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as physics from '../../src/physics.js';
import { TEAMS, TM } from '../../src/clubs.js';
import { RULES, ruleSet } from '../../src/rules.js';
import { addCareer, migrate, S } from '../../src/store.js';
import { blockWinner, curCup, recordMatch, startCup } from '../../src/career.js';
import { decodeRep, encodeRep, repWorld, w8 } from '../../src/match/replay-data.js';
import { swIsCurrent } from '../../tools/release.js';

const { DT, FH, FORMS, FW, PR, applyPhys, makeWorld, moving, resetPositions, startLog, step } = physics;
const run = (w) => {
  for (let i = 0; i < 4000 && !w.goal && moving(w); i++) step(w, DT);
  return w;
};

test('sw.js lists the current files (if not: npm run release)', () => assert.ok(swIsCurrent()));

test('no kick-off formation can be beaten by the ball going straight down the middle', () => {
  applyPhys();
  FORMS.forEach((_, f) => {
    for (const mx of [false, true])
      for (const dir of [-1, 1]) {
        const w = makeWorld();
        resetPositions(w, { f, mx });
        w.b[8].vy = dir * 1100;
        run(w);
        assert.ok(w.touches.length, `formation ${f}, mirrored ${mx}, direction ${dir}`);
      }
  });
});

test('no kick-off formation allows a direct goal', () => {
  applyPhys();
  FORMS.forEach((_, f) => {
    for (let k = 0; k < 4; k++)
      for (const v of [500, 700, 900, 1010]) {
        const start = makeWorld();
        resetPositions(start, { f });
        const p = start.b[k],
          d = Math.hypot(FW / 2 - p.x, FH / 2 - p.y),
          half = Math.asin(26 / d);
        for (let a = -half; a <= half; a += 0.005) {
          const w = makeWorld();
          resetPositions(w, { f });
          startLog(w, k);
          const dir = Math.atan2(FH / 2 - p.y, FW / 2 - p.x) + a;
          Object.assign(w.b[k], { vx: Math.cos(dir) * v, vy: Math.sin(dir) * v });
          run(w);
          const direct = w.log.every((e) => !e.ball || e.hit === k);
          assert.ok(w.goal !== 1 || !direct, `formation ${f}, player ${k}, speed ${v}`);
        }
      }
  });
});

test('pieces stay on the pitch and stop, at every extreme of the physics rules', () => {
  const items = RULES.find((s) => s.id === 'phys').items;
  const ends = (it) => (it.type === 'range' ? [it.min, it.max] : [it.opts[0].v, it.opts.at(-1).v]);
  for (const it of items)
    for (const v of ends(it)) {
      applyPhys(ruleSet({ [it.k]: v }));
      for (let shot = 0; shot < 12; shot++) {
        const w = makeWorld();
        resetPositions(w);
        const a = (shot / 12) * Math.PI * 2;
        Object.assign(w.b[3], { vx: Math.cos(a) * 1100, vy: Math.sin(a) * 1100 });
        run(w);
        assert.ok(w.goal || !moving(w), `${it.k}=${v} never settles`);
        for (const o of w.b.slice(0, 8))
          assert.ok(o.x > 0 && o.x < FW && o.y > -PR && o.y < FH + PR, `${it.k}=${v} piece off the pitch`);
      }
    }
  applyPhys();
});

test('a saved goal goes in again when it is replayed', () => {
  applyPhys();
  const w = makeWorld();
  resetPositions(w);
  w.b.slice(4, 8).forEach((o, i) => Object.assign(o, { x: i % 2 ? 30 : 310, y: 200 + i * 40 }));
  Object.assign(w.b[8], { x: 171.234567, y: 80.7654321 });
  Object.assign(w.b[3], { x: 170, y: 150 });
  const turn = { k: 3, vx: 0.123456, vy: -700.98765, s: w8(w) };
  const saved = JSON.parse(JSON.stringify(encodeRep({ turns: [turn], reach: [0, 0, 0, 0] })));
  const back = decodeRep(saved);
  assert.equal(run(repWorld(back.turns[0], back.reach)).goal, 1);
});

test('thirty cups in a row keep consistent brackets and awards', () => {
  const players = ['A', 'B', 'C', 'D'].map((name, i) => ({ name, num: i + 1 }));
  addCareer(
    migrate({ created: 1, club: { name: 'T', short: 'T', color: '#f00', players }, cups: [], matches: [], events: [] }),
  );
  for (let n = 1; n <= 30; n++) {
    startCup();
    const cup = curCup();
    assert.equal(cup.no, n);
    assert.equal(new Set(TEAMS.map((t) => t.id)).size, TEAMS.length);
    while (cup.status === 'live') {
      const win = Math.random() < 0.6;
      const goals = [0, 1, 2].map((p) => ({ t: win ? 0 : 1, p, og: false }));
      const four = () => [0, 0, 0, 0];
      const st = four().map(() => ({ sv: 0, bl: 0, onT: 0 }));
      recordMatch({ score: win ? [3, 0] : [0, 3], goals, shots: four(), touches: four(), st });
    }
    assert.ok(
      cup.opps.every((id, i) => TM(id) && cup.opps.indexOf(id) === i),
      'never the same opponent twice',
    );
    assert.equal(cup.status === 'won', cup.res.length === 5 && cup.res[4].us === 3);
    assert.ok(cup.final && cup.champion && cup.awards.boot);
  }
  assert.equal(S.cups.length, 30);
  assert.equal(typeof blockWinner, 'function');
});

test('thirty cups in a skill career: point scores, awards, and own goals that cost points', () => {
  const players = ['A', 'B', 'C', 'D'].map((name, i) => ({ name, num: i + 1 }));
  const club = { name: 'Skill', short: 'S', color: '#f00', players };
  addCareer(migrate({ created: 2, skill: { target: 9, plays: 2 }, club, cups: [], matches: [], events: [] }));
  const four = () => [0, 0, 0, 0];
  for (let n = 1; n <= 30; n++) {
    startCup();
    const cup = curCup();
    for (const v of cup.via) if (v) assert.ok(v.sw >= 9 && v.sw <= 11 && v.sl < 9 && v.sl >= 0);
    while (cup.status === 'live') {
      const win = Math.random() < 0.7;
      const goals = [
        { t: win ? 0 : 1, p: 1, og: false, pts: 5, feats: ['wall', 'mate'] },
        { t: win ? 0 : 1, p: 1, og: true, pts: -1, feats: [] },
        { t: win ? 0 : 1, p: 2, og: false, pts: 4, feats: ['area'] },
      ];
      const { m } = recordMatch({
        score: win ? [9, -1] : [-1, 9],
        goals,
        shots: four(),
        touches: four(),
        st: four().map(() => ({ sv: 0, bl: 0, onT: 0 })),
      });
      assert.ok(m.headline && !/undefined|NaN|[^–]-\d/.test(m.headline), m.headline);
    }
    assert.ok(cup.final.sw >= 9 && cup.final.sl < 9);
    assert.ok(cup.awards.boot.n >= 2);
  }
  const wins = S.matches.filter((m) => m.us > m.them).length;
  assert.equal(S.club.players[1].goals, wins, 'a goal is still one goal');
  assert.equal(S.club.players[1].ogs, S.matches.length - wins);
  const boots = S.cups.filter((c) => c.awards.boot.team === 'us');
  assert.ok(boots.length && boots.every((c) => c.awards.boot.n === c.top.n), 'the boot counts points');
  for (const k of ['trick', 'gem']) assert.ok(S.cups.every((c) => c.awards[k].n >= 1));
  assert.ok(S.events.some((e) => e.text.startsWith('📖')) && !S.events.some((e) => e.text.includes('Hat-trick')));
});
