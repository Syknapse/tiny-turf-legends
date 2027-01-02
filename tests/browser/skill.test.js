import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, openGame, until } from './helpers.js';

const quick = (page) => page.evaluate(() => JSON.parse(localStorage.flickcup_quick_v1));

test('skill match: points, replay labels, result and its own record', async () => {
  const page = await openGame();
  await act(page, 'quick');
  await act(page, 'qmode', '[data-m=skill]');
  await page.waitForSelector('text=First to 7 points');
  await page.$eval('[data-rng=target]', (el) => {
    el.value = 5;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForSelector('text=First to 5 points');
  await act(page, 'qplay', '[data-d="3"]');
  await until(page, () => window.FC.M.phase === 'aim');
  // a long shot straight down the middle, with everybody else moved away
  await page.evaluate(() => {
    const { b } = window.FC.M.w;
    b.forEach((o, i) => i < 8 && Object.assign(o, { x: 20 + (i % 4) * 30, y: i < 4 ? 500 : 455 }));
    Object.assign(b[8], { x: 170, y: 330 });
    Object.assign(b[3], { x: 170, y: 370 });
    window.FC.fire(3, 0, -1100);
  });
  await until(page, () => window.FC.M.banner);
  const m = await page.evaluate(() => ({
    score: window.FC.M.score,
    text: window.FC.M.banner.text,
    f: window.FC.M.banner.feats,
  }));
  assert.deepEqual(m, { score: [2, 0], text: 'GOAL! +2', f: 'LONG SHOT +1' });
  await page.waitForSelector('[data-r=skip]');
  await until(page, () => window.FC.M.fl.some((f) => f.text === 'LONG SHOT +1'));
  await page.click('[data-r=skip]');
  await page.evaluate(() => {
    Object.assign(window.FC, { auto: true, speed: 25 });
    if (window.FC.M.phase === 'aim') window.FC.M.phase = 'bot';
  });
  await page.waitForSelector('text=Play again', { timeout: 90000 });
  const points = await page.$$eval('#points .round > b:last-child', (x) =>
    x.map((e) => +e.textContent.replace('−', '-')),
  );
  const q = await quick(page);
  assert.equal(
    points.reduce((a, b) => a + b),
    q.skill.pf + q.skill.pa,
  );
  assert.ok(Math.max(q.skill.pf, q.skill.pa) >= 5);
  assert.equal(q.skill.w + q.skill.l, 1);
  assert.ok(q.skill.best >= 2);
  assert.equal(q.w + q.l + q.gf + q.ga, 0, 'the classic record is separate');
  await act(page, 'home');
  await page.reload();
  await act(page, 'quick');
  assert.equal(await page.locator('[data-a=qmode].on').textContent(), '🎯 Skill');
  assert.deepEqual(page.errors, []);
});

// clears the pitch, puts the ball and one piece in place, and shoots
const shoot = (page, k, from, ball, vy) =>
  page.evaluate(
    ([k, from, ball, vy]) => {
      const { b } = window.FC.M.w;
      b.forEach((o, i) => i < 8 && Object.assign(o, { x: 20 + (i % 4) * 30, y: i < 4 ? 300 : 255 }));
      Object.assign(b[8], { x: ball[0], y: ball[1] });
      Object.assign(b[k], { x: from[0], y: from[1] });
      window.FC.fire(k, 0, vy);
    },
    [k, from, ball, vy],
  );
const state = (page) =>
  page.evaluate(() => {
    const { score, turn, left, banner, phase } = window.FC.M;
    return { score, turn, left, text: banner && banner.text, phase };
  });

test('several plays per turn, plain goals, own goals and replays of their best goals', async () => {
  const page = await openGame();
  await page.evaluate(() =>
    localStorage.setItem('flickcup_quick_v1', JSON.stringify({ w: 0, l: 0, gf: 0, ga: 0, rules: { kick: 'me' } })),
  );
  await page.reload();
  await act(page, 'quick');
  await act(page, 'qmode', '[data-m=skill]');
  await act(page, 'sv', '[data-k=plays][data-v="2"]');
  await act(page, 'qplay', '[data-d="3"]');
  const ours = () => until(page, () => window.FC.M.phase === 'aim');
  await ours();
  assert.equal((await state(page)).left, 2);
  await shoot(page, 3, [250, 400], [170, 270], -100);
  await ours();
  assert.deepEqual((({ turn, left }) => ({ turn, left }))(await state(page)), { turn: 0, left: 1 }, 'still our turn');

  // into our own goal: we lose a point, and they kick off with both plays
  await shoot(page, 3, [170, 380], [170, 440], 700);
  await until(page, () => window.FC.M.banner);
  let s = await state(page);
  assert.deepEqual([s.score, s.text], [[-1, 0], 'OWN GOAL −1']);
  await until(page, () => !window.FC.M.banner);
  s = await state(page);
  assert.deepEqual([s.turn, s.left, s.phase], [1, 2, 'bot']);

  // they score a long shot: it is replayed, and then we kick off
  await shoot(page, 7, [170, 160], [170, 210], 1100);
  await page.waitForSelector('[data-r=skip]');
  await until(page, () => window.FC.M.rp.w.goal === 2);
  await page.click('[data-r=skip]');
  await ours();
  s = await state(page);
  assert.deepEqual([s.score, s.left], [[-1, 2], 2]);

  // a plain goal shows 1, without a plus
  await shoot(page, 3, [170, 180], [170, 120], -700);
  await until(page, () => window.FC.M.banner);
  s = await state(page);
  assert.deepEqual([s.score, s.text], [[0, 2], 'GOAL! 1']);
  assert.deepEqual(page.errors, []);
});
