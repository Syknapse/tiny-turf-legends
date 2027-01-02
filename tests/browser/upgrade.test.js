// Saves made by real older versions must open, keep their history and stay playable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, autoMatch, fixture, openGame, until, visitTabs } from './helpers.js';

const careersIn = (saves) =>
  JSON.parse(saves.flickcup_index_v1).list.map((key) => ({ key, data: JSON.parse(saves[key]) }));

test('upgrades from old versions', { concurrency: true }, async (t) => {
  const versions = ['v3', 'v4_0', 'v4_4', 'v5_0'].map((version) =>
    t.test(version, async () => {
      const saves = fixture(version);
      const careers = careersIn(saves);
      const page = await openGame({ saves });
      assert.equal(await page.locator('[data-a=open]').count(), careers.length);

      for (const { key, data } of careers) {
        await act(page, 'open', `[data-k="${key}"]`);
        const now = await page.evaluate(() => window.FC.S);
        assert.equal(now.club.name, data.club.name);
        assert.equal(now.matches.length, data.matches.length);
        assert.deepEqual(
          now.club.players.map((p) => [p.name, p.num, p.goals]),
          data.club.players.map((p) => [p.name, p.num, p.goals]),
        );
        assert.equal(now.rules.maxv, 900, 'old careers are locked to the default rules');
        await visitTabs(page);
        await act(page, 'home');
      }

      await act(page, 'open', `[data-k="${careers[0].key}"]`);
      if (await page.locator('[data-a=newcup]').count()) await act(page, 'newcup');
      await autoMatch(page);
      await visitTabs(page);
      await page.reload();
      assert.equal(await page.evaluate(() => window.FC.S.matches.length), careers[0].data.matches.length + 1);
      const settings = await page.evaluate(() => JSON.parse(localStorage.flickcup_settings_v1 || '{}'));
      if (version !== 'v5_0') assert.equal(settings.c.sound, false, 'the old sound switch is carried over');
      assert.deepEqual(page.errors, []);
    }),
  );

  const replay = t.test('a goal saved by v4.4 still goes in', async () => {
    const saves = fixture('v4_4');
    const page = await openGame({ saves });
    await act(page, 'open', `[data-k="${careersIn(saves)[0].key}"]`);
    await act(page, 'tab', '[data-t=story]');
    await act(page, 'replay');
    await until(page, () => window.FC.M.rp.w.goal === 1);
    await page.click('[data-r=close]');
    await page.waitForSelector('.tabs');
    assert.deepEqual(page.errors, []);
  });
  await Promise.all([...versions, replay]);
});
