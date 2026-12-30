import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, autoMatch, foundClub, openGame, scoreGoal, until } from './helpers.js';

test('only a real pull shoots', async () => {
  const page = await openGame();
  await act(page, 'quick');
  await act(page, 'qplay', '[data-d="1"]');
  await until(page, () => window.FC.M.phase === 'aim');
  const at = await page.evaluate(() => {
    const s = Math.min((innerWidth - 12) / 360, (innerHeight - 126) / 640);
    const o = window.FC.M.w.b[0];
    return [(innerWidth - 340 * s) / 2 + o.x * s, 92 + (innerHeight - 126 - 620 * s) / 2 + 40 * s + o.y * s];
  });
  const pull = async (px, ms) => {
    await page.mouse.move(...at);
    await page.mouse.down();
    await page.mouse.move(at[0], at[1] + px, { steps: 3 });
    await page.waitForTimeout(ms);
    await page.mouse.up();
    return page.evaluate(() => window.FC.M.shots[0]);
  };
  assert.equal(await pull(12, 200), 0, 'a tiny pull does nothing');
  assert.equal(await pull(60, 200), 1, 'a real pull shoots');
  assert.deepEqual(page.errors, []);
});

test('goal replay: plays, waits, saves, and can be watched from the story', async () => {
  const page = await openGame();
  await foundClub(page);
  // custom physics, to prove a saved goal uses the physics of its own career
  await page.evaluate(() => Object.assign(window.FC.S.rules, { fric: 0.75, bwall: 1.25, gw: 130, bmass: 0.55 }));
  await act(page, 'play');
  await scoreGoal(page);
  await page.waitForSelector('[data-r=skip]');
  await page.waitForSelector('[data-r=again]');
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.FC.M.phase), 'replay', 'waits for a tap');
  await page.click('[data-r=save]');
  await page.click('[data-r=again]');
  await page.click('[data-r=skip]');
  assert.notEqual(await page.evaluate(() => window.FC.M.phase), 'replay');
  await page.evaluate(() => {
    Object.assign(window.FC, { auto: true, speed: 25 });
    if (window.FC.M.phase === 'aim') window.FC.M.phase = 'bot';
  });
  await act(page, 'hub');
  await page.evaluate(() => (window.FC.auto = false));
  await act(page, 'replay');
  await until(page, () => window.FC.M.rp.w.goal === 1);
  await page.click('[data-r=close]');
  await page.waitForSelector('.tabs');
  assert.deepEqual(page.errors, []);
});

test('leaving a match does not count it', async () => {
  const page = await openGame();
  await foundClub(page);
  await act(page, 'play');
  await page.click('#mbtn');
  await page.click('[data-x=leave]');
  assert.equal(await page.evaluate(() => window.FC.S.matches.length), 0);
  await autoMatch(page);
  assert.equal(await page.evaluate(() => window.FC.S.matches.length), 1);
  assert.deepEqual(page.errors, []);
});
