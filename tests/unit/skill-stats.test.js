import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TRICKS,
  boxScore,
  clubRecords,
  combos,
  cupTotals,
  flowOf,
  opponentTotals,
  playerTotals,
  starOf,
  trickBook,
} from '../../src/skill-stats.js';
import { skillEvents, skillHeadline } from '../../src/skill-story.js';
import { migrate } from '../../src/store.js';

const goal = (t, p, pts, ...feats) => ({ t, p, pts, feats, og: false });
const own = (team, p) => ({ t: 1 - team, p, pts: -1, feats: [], og: true });
const stops = (...n) => n.map((sv) => ({ sv, bl: 0, onT: 0 }));
const A = {
  opp: 'kest',
  cup: 1,
  round: 0,
  us: 8,
  them: 5,
  st: stops(4, 0, 0, 0),
  goals: [
    goal(1, 2, 5, 'wall', 'mate'),
    own(0, 1),
    goal(0, 1, 3, 'wall'),
    goal(0, 1, 2, 'long'),
    goal(0, 3, 4, 'area'),
  ],
};
const B = {
  opp: 'kest',
  cup: 1,
  round: 1,
  us: 2,
  them: 7,
  st: stops(0, 0, 0, 0),
  goals: [goal(0, 1, 3, 'wall'), own(1, 2), goal(1, 2, 4, 'area'), own(0, 0), goal(1, 0, 4, 'wall', 'long')],
};
const career = (...matches) => ({
  skill: { target: 7, plays: 1 },
  club: { name: 'Us', players: ['Ana', 'Bo', 'Cy', 'Di'].map((name, i) => ({ name, num: i })) },
  matches,
  cups: [],
});
const kest = { name: 'Kestrel', pl: ['K', 'L', 'M', 'N'].map((n) => [n, 1]) };

test('the points of the four players add up to the score, own goals included', () => {
  const box = boxScore(A);
  assert.deepEqual(
    box.map((b) => b.pts),
    [0, 4, 0, 4],
  );
  assert.equal(box[1].goals, 2);
  assert.equal(starOf(A).p, 1, 'level on impact: the most points decides');
  const them = opponentTotals(career(A, B));
  assert.equal(
    them.reduce((n, x) => n + x.pts, 0),
    A.them + B.them,
  );
});
test('how a match went: lead changes, comeback and best run', () => {
  const f = flowOf(A);
  assert.deepEqual(f.score, [
    [0, 0],
    [0, 5],
    [-1, 5],
    [2, 5],
    [4, 5],
    [8, 5],
  ]);
  assert.deepEqual([f.changes, f.comeback, f.run.team, f.run.pts], [1, 6, 0, 9]);
  assert.equal(flowOf(B).comeback, 4, 'for a defeat, the lead we lost');
});
test('career totals, trick book, combinations and records', () => {
  const c = career(A, B),
    t = playerTotals(c);
  assert.deepEqual(
    t.map((p) => p.pts),
    [-1, 7, 0, 4],
  );
  assert.deepEqual([t[3].winners, t[1].best.pts, t[1].style], [1, 3, null]);
  assert.equal(playerTotals(career(A, B, A))[1].style, 'wall', 'three times the same trick earns a name');
  const book = trickBook(c);
  assert.deepEqual([book.wall.n, book.wall.first.p, book.mate.n], [2, 1, 0]);
  assert.deepEqual(combos(c), []);
  assert.deepEqual(combos(career({ ...A, goals: [goal(0, 1, 4, 'wall', 'long')] })), [
    { feats: ['long', 'wall'], n: 1 },
  ]);
  const r = clubRecords(c);
  assert.deepEqual([r.goal.n, r.comeback.n, r.slip.n, r.run.n, r.comebacks], [4, 6, 4, 9, 1]);
});
test('headlines and story entries tell what happened', () => {
  assert.equal(skillHeadline(career(A), A, kest), 'Us come from 6 points down to stun Kestrel');
  assert.match(skillHeadline(career(B), B, kest), /let a 4-point lead slip/);
  const text = skillEvents(career(A), A, kest).map((e) => e[0]);
  assert.ok(text.some((t) => t.startsWith('📖') && t.includes(`3 of ${TRICKS.length}`)));
  assert.ok(text.some((t) => t.startsWith('↩️')));
  assert.ok(!text.some((t) => t.includes('record')), 'the first match sets records, it does not break them');
});
test('skill careers from 5.0: the Golden Boot changes from goals to points, once', () => {
  const saves = JSON.parse(readFileSync(new URL('../fixtures/v5_0.json', import.meta.url)));
  const load = () =>
    JSON.parse(saves.flickcup_index_v1)
      .list.map((k) => JSON.parse(saves[k]))
      .find((c) => c.skill);
  const old = load(),
    c = migrate(load());
  const boots = (x) => x.club.players.reduce((n, p) => n + p.aw.boot, 0);
  assert.equal(boots(c), boots(old), 'no trophy is lost or invented');
  c.cups.forEach((cup, i) => {
    if (!cup.final) return;
    const best = Math.max(...cupTotals(c, cup).pts);
    assert.equal(cup.awards.boot.team, old.cups[i].awards.boot.team);
    if (cup.awards.boot.team === 'us') assert.equal(cup.awards.boot.n, best);
    else assert.ok(cup.awards.boot.n > best);
  });
  const again = structuredClone(c);
  assert.deepEqual(migrate(again), c);
});
