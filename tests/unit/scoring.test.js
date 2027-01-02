// What goals are worth in skill matches, using real shots on a real pitch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, FH, applyPhys, makeWorld, moving, startLog, step } from '../../src/physics.js';
import { FEATS, bonusText, rateGoal, resultText, scoreAfter } from '../../src/scoring.js';
import { TRICKS } from '../../src/skill-stats.js';
import { aiChoose } from '../../src/ai.js';

applyPhys();
// Everyone out of the way in a far corner area unless placed; `shot` is [piece, vx, vy].
function play(place, [k, vx, vy], { log = true } = {}) {
  const w = makeWorld();
  w.b.forEach((o, i) => Object.assign(o, { x: 20 + (i % 4) * 36, y: i < 4 ? 500 : 455 }));
  for (const i in place) Object.assign(w.b[i], { x: place[i][0], y: place[i][1] });
  if (log) startLog(w, k);
  Object.assign(w.b[k], { vx, vy });
  for (let i = 0; i < 4000 && !w.goal && moving(w); i++) step(w, DT);
  return w;
}
const rate = (w, k, team, save) => {
  const { pts, feats } = rateGoal(w, k, team, save);
  return [pts, ...feats.map((f) => f.f).sort()];
};
test('a plain goal is 1, and a counter-attack adds 1', () => {
  const w = play({ 8: [170, 120], 3: [170, 180] }, [3, 0, -700]);
  assert.equal(w.goal, 1);
  assert.deepEqual(rate(w, 3, 0), [1]);
  assert.deepEqual(rate(w, 3, 0, true), [2, 'counter']);
});

test('distance: halfway line, own half, own goal area', () => {
  const from = (y) => rate(play({ 8: [170, y], 3: [170, y + 40] }, [3, 0, -1100]), 3, 0);
  assert.deepEqual(from(270), [1], 'a kick-off is not a long shot');
  assert.deepEqual(from(330), [2, 'long']);
  assert.deepEqual(from(485), [4, 'area'], 'instead of the long shot, not on top of it');
});

test('the same feats count for the other team', () => {
  const w = play({ 8: [170, FH - 330], 5: [170, FH - 370], 0: [20, 300], 1: [20, 340] }, [5, 0, 1100]);
  assert.equal(w.goal, 2);
  assert.deepEqual(rate(w, 5, 1), [2, 'long']);
});

test('each trick is recognised on its own', () => {
  // ball, shooter (piece 3), teammate (2), opponent (6), direction in degrees, speed
  const cases = [
    ['wall', 3, [307, 121], [275, 129], [90, 46], [180, 158], 16, 900],
    ['mate', 3, [31, 50], [66, 209], [188, 41], [283, 107], 258, 800],
    ['run', 2, [217, 58], [306, 137], [157, 160], [56, 149], 340, 900],
    ['opp', 2, [195, 81], [288, 184], [101, 69], [128, 55], 230, 700],
    ['tight', 2, [290, 110], [291, 143], [152, 95], [63, 148], 303, 900],
    ['post', 1, [176, 152], [218, 194], [285, 203], [83, 147], 208, 800],
  ];
  for (const [feat, pts, ball, shooter, mate, opp, angle, v] of cases) {
    const r = (angle * Math.PI) / 180;
    const w = play({ 8: ball, 3: shooter, 2: mate, 6: opp }, [3, Math.cos(r) * v, Math.sin(r) * v]);
    assert.equal(w.goal, 1, feat);
    assert.deepEqual(rate(w, 3, 0), [pts, feat]);
  }
});

test('a tight gap between two players counts as a tight angle', () => {
  // two opponents either side of a straight shot, `gap` apart
  const through = (gap, x = 170) =>
    rate(
      play({ 8: [170, 150], 3: [170, 190], 6: [x - 17 - gap / 2, 70], 7: [x + 17 + gap / 2, 70] }, [3, 0, -900]),
      3,
      0,
    );
  assert.deepEqual(through(24), [2, 'tight']);
  assert.deepEqual(through(34), [2, 'tight']);
  assert.deepEqual(through(40), [1], 'wider than two balls');
  assert.ok(!through(30, 178).includes('tight'), 'touching one of them is not clean through');
});

test('distance from the player to the ball: more than a third and more than half of the pitch', () => {
  const from = (d) => rate(play({ 8: [170, 100], 3: [170, 100 + d] }, [3, 0, -1100]), 3, 0);
  assert.deepEqual(from(170), [1]);
  assert.deepEqual(from(190), [2, 'far']);
  assert.deepEqual(from(280), [3, 'vfar'], 'instead of the shorter one, not on top of it');
});

test('knocking another player into the ball', () => {
  // teammate (2) or opponent (6) stands between the shooter and the ball
  for (const other of [2, 6])
    assert.deepEqual(rate(play({ 8: [170, 80], [other]: [170, 115], 3: [170, 200] }, [3, 0, -900]), 3, 0), [
      2,
      'knock',
    ]);
  // and it adds up with the rest
  const w = play({ 8: [170, 330], 6: [170, 365], 3: [170, 440] }, [3, 0, -1500]);
  assert.equal(w.goal, 1);
  assert.deepEqual(rate(w, 3, 0), [3, 'knock', 'long']);
});

test('the bonus is what comes on top of the 1 point', () => {
  assert.deepEqual([1, 4, -1].map(bonusText), ['', '+3', '']);
});

test('an own goal costs a point, whatever the ball touched on the way', () => {
  const w = play({ 8: [170, 120], 7: [170, 180] }, [7, 0, -700]);
  assert.equal(w.goal, 1);
  assert.deepEqual(rateGoal(w, 7, 0), { pts: -1, feats: [] });
});

test('keeping the log does not change the movement', () => {
  const at = (log) =>
    play({ 8: [100, 150], 3: [170, 220], 6: [150, 60] }, [3, -610, -333], { log }).b.map((o) => [o.x, o.y, o.vx, o.vy]);
  assert.deepEqual(at(true), at(false));
});

test('good opponents go for goals that are worth more', () => {
  // the same position, with and without skill scoring: the average goal must be worth more when points matter
  const average = (skillMatch) => {
    let pts = 0,
      goals = 0;
    for (let n = 0; n < 60; n++) {
      const place = { 8: [110, 150], 3: [150, 230], 2: [60, 210], 6: [170, 30] };
      const w = makeWorld();
      w.b.forEach((o, i) => Object.assign(o, { x: 20 + (i % 4) * 36, y: i < 4 ? 500 : 455 }));
      for (const i in place) Object.assign(w.b[i], { x: place[i][0], y: place[i][1] });
      const a = aiChoose(w, 0, 0.95, skillMatch);
      const r = play(place, [a.k, a.vx, a.vy]);
      if (r.goal !== 1) continue;
      goals++;
      pts += rateGoal(r, a.k, 0).pts;
    }
    return pts / goals;
  };
  assert.ok(average(true) > average(false));
});

test('every feat has a label and a whole number of points', () => {
  for (const f of Object.values(FEATS)) assert.ok(f.label && Number.isInteger(f.pts));
});

test('running score, in classic and skill matches', () => {
  assert.deepEqual(scoreAfter([{ t: 0 }, { t: 1, og: true }, { t: 0 }]), [2, 1]);
  const skill = [
    { t: 0, pts: 3 },
    { t: 0, og: true, pts: -1 },
    { t: 1, pts: 2 },
  ];
  assert.deepEqual(scoreAfter(skill), [3, 1]);
  assert.deepEqual(scoreAfter(skill, 2), [3, -1]);
  assert.equal(resultText(7, -1), '7 – −1');
});

test('a goal with plays left in the turn earns 1 for each of them', () => {
  const w = play({ 8: [170, 120], 3: [170, 180] }, [3, 0, -700]);
  const names = (spare) => {
    const { pts, feats } = rateGoal(w, 3, 0, false, spare);
    return [pts, ...feats.map((f) => f.f)];
  };
  assert.deepEqual([0, 1, 2].map(names), [[1], [2, 'spare'], [3, 'spare2']]);
  assert.ok(!TRICKS.includes('spare') && !TRICKS.includes('spare2'), 'it is a bonus, not a trick');
  const own = play({ 8: [170, 120], 7: [170, 180] }, [7, 0, -700]);
  assert.equal(rateGoal(own, 7, 0, false, 2).pts, -1);
});
