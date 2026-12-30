import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, autoMatch, foundClub, openGame, visitTabs } from './helpers.js';

test('a new club plays a cup to its end and starts the next', async () => {
  const page = await openGame();
  await foundClub(page);
  let played = 0;
  while (await page.locator('[data-a=play]').count()) {
    await autoMatch(page);
    played++;
  }
  const cup = await page.evaluate(() => window.FC.S.cups[0]);
  assert.equal(cup.res.length, played);
  assert.notEqual(cup.status, 'live');
  assert.ok(cup.champion && cup.runner);
  assert.deepEqual(Object.keys(cup.awards).sort(), ['boot', 'glove', 'wall']);
  await visitTabs(page);
  await act(page, 'tab', '[data-t=squad]');
  await act(page, 'player', '[data-p="0"]');
  await page.click('.modal [data-a=close]');
  await act(page, 'tab', '[data-t=rivals]');
  await page.locator('[data-a=rival]').first().click();
  await page.click('.modal [data-a=close]');
  await act(page, 'tab', '[data-t=cups]');
  await page.locator('[data-a=match]').first().click();
  await page.click('.modal [data-a=close]');
  await act(page, 'newcup');
  assert.equal(await page.evaluate(() => window.FC.S.cups.length), 2);
  await autoMatch(page);
  assert.deepEqual(page.errors, []);
});

test('custom career rules are kept, applied and locked', async () => {
  const page = await openGame();
  await act(page, 'newcareer');
  await page.fill('#cname', 'Rules FC');
  await act(page, 'page', '[data-p=newrules]');
  await act(page, 'sv', '[data-k=kick][data-v=\'"me"\']');
  await act(page, 'sv', '[data-k=guide][data-v="5"]');
  await act(page, 'sv', '[data-k=corners][data-v="0"]');
  await page.locator('.wrap > [data-a=backnc]').click();
  assert.equal(await page.inputValue('#cname'), 'Rules FC');
  await act(page, 'found');
  await act(page, 'play');
  const m = await page.evaluate(() => ({ turn: window.FC.M.turn, levels: window.FC.M.levels }));
  assert.deepEqual(m, { turn: 0, levels: [5, 5, 5, 5] });
  await page.click('#mbtn');
  await page.click('[data-x=leave]');
  await act(page, 'home');
  await act(page, 'settings');
  await act(page, 'page', '[data-p=crules]');
  assert.ok(await page.$$eval('.seg button, .rng input', (x) => x.length > 0 && x.every((b) => b.disabled)));
  assert.deepEqual(page.errors, []);
});

test('quick match plays to a result', async () => {
  const page = await openGame();
  await page.evaluate(() => Object.assign(window.FC, { auto: true, speed: 25 }));
  await act(page, 'quick');
  await act(page, 'qplay', '[data-d="3"]');
  await page.waitForSelector('text=Play again', { timeout: 90000 });
  const q = await page.evaluate(() => JSON.parse(localStorage.flickcup_quick_v1));
  assert.equal(q.w + q.l, 1);
  assert.deepEqual(page.errors, []);
});
