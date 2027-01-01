import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, openGame, until } from './helpers.js';

const quick = (page) => page.evaluate(() => JSON.parse(localStorage.flickcup_quick_v1));

test('skill match: points, replay labels, result and its own record', async () => {
  const page = await openGame();
  await act(page, 'quick');
  await act(page, 'qmode', '[data-m=skill]');
  await page.waitForSelector('text=First to 6 points');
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
  const points = await page.$$eval('#points .round > b:last-child', (x) => x.map((e) => +e.textContent));
  const q = await quick(page);
  assert.equal(
    points.reduce((a, b) => a + b),
    q.skill.pf + q.skill.pa,
  );
  assert.ok(Math.max(q.skill.pf, q.skill.pa) >= 6);
  assert.equal(q.skill.w + q.skill.l, 1);
  assert.ok(q.skill.best >= 2);
  assert.equal(q.w + q.l + q.gf + q.ga, 0, 'the classic record is separate');
  await act(page, 'home');
  await page.reload();
  await act(page, 'quick');
  assert.equal(await page.locator('.seg .on').textContent(), '🎯 Skill');
  assert.deepEqual(page.errors, []);
});
