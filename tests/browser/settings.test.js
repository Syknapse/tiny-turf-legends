import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { act, fixture, foundClub, openGame } from './helpers.js';

const comfort = (page) => page.evaluate(() => JSON.parse(localStorage.flickcup_settings_v1).c);

test('comfort settings are saved and can be reset one by one, by section or all together', async () => {
  const page = await openGame();
  const slide = (k, v) =>
    page.$eval(
      `[data-rng=${k}]`,
      (el, value) => {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      },
      v,
    );
  await act(page, 'settings');
  await act(page, 'page', '[data-p=feel]');
  await slide('vol', 50);
  await act(page, 'sv', '[data-k=vstr][data-v="0.6"]');
  await act(page, 'sv', '[data-k=vb_hit][data-v=false]');
  assert.deepEqual(await comfort(page), { vol: 50, vstr: 0.6, vb_hit: false });
  await act(page, 'sr', '[data-k=vol]');
  assert.deepEqual(await comfort(page), { vstr: 0.6, vb_hit: false });
  await act(page, 'ss', '[data-sec=vib]');
  assert.deepEqual(await comfort(page), {});
  await act(page, 'settings');
  for (const p of ['screen', 'controls', 'qrules']) {
    await act(page, 'page', `[data-p=${p}]`);
    await act(page, 'settings');
  }
  await act(page, 'page', '[data-p=screen]');
  await slide('rpn', 5);
  await act(page, 'settings');
  await act(page, 'sall');
  await page.click('[data-x=ok]');
  assert.deepEqual(await comfort(page), {});
  assert.deepEqual(page.errors, []);
});

test('backup, delete and restore', async () => {
  const page = await openGame({ saves: fixture('v4_4') });
  await act(page, 'settings');
  const [download] = await Promise.all([page.waitForEvent('download'), act(page, 'share')]);
  const file = await download.path();
  const backup = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(backup.careers.length, 2);
  await page.locator('[data-a=del]').first().click();
  await page.click('[data-x=ok]');
  assert.equal(await page.locator('[data-a=del]').count(), 1);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), act(page, 'import')]);
  await chooser.setFiles(file);
  await page.waitForSelector('[data-a=open] >> nth=1');
  const names = await page.$$eval('.card .hl', (x) => x.map((e) => e.textContent).sort());
  assert.deepEqual(names, backup.careers.map((c) => c.club.name).sort());
  assert.deepEqual(page.errors, []);
});

test('a club needs a name and different shirt numbers', async () => {
  const page = await openGame();
  await act(page, 'newcareer');
  await act(page, 'found');
  assert.match(await page.textContent('#toast'), /name/);
  await page.fill('#pn1', '1');
  await page.fill('#cname', 'X');
  await act(page, 'found');
  assert.match(await page.textContent('#toast'), /different/);
  await page.fill('#pn1', '5');
  await act(page, 'home');
  await foundClub(page);
  assert.deepEqual(page.errors, []);
});
