// The offline copy, moving from one version to the next, and the screen shown when the game cannot start.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture, openGame, ROOT, serve, until } from './helpers.js';

const FILES = ['index.html', 'styles.css', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'src'];
const edit = (path, fn) => writeFileSync(path, fn(readFileSync(path, 'utf8')));

async function copyOfSite(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ttl-'));
  for (const f of FILES) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
  const site = await serve(dir);
  t.after(() => {
    site.close();
    rmSync(dir, { recursive: true });
  });
  // publishes a change to one file, with sw.js updated to match unless told otherwise
  const publish = (file, fn, { fingerprint = true } = {}) => {
    edit(join(dir, file), fn);
    const hash = createHash('sha256')
      .update(readFileSync(join(dir, file)))
      .digest('hex')
      .slice(0, 16);
    edit(join(dir, 'sw.js'), (s) =>
      s
        .replace(/ttl-[^']*/, 'ttl-' + (fingerprint ? hash : 'wrong'))
        .replace(new RegExp(`'${file}': '\\w+'`), `'${file}': '${fingerprint ? hash : '0000000000000000'}'`),
    );
  };
  return { ...site, dir, publish };
}
const release = (v) => (s) => s.replace(/RELEASE = '[^']*'/, `RELEASE = '${v}'`);
const showsVersion = (page, v) => page.waitForSelector(`text=Version ${v}`);
const installed = (page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
const open = (site, saves) => openGame({ url: site.url, serviceWorkers: 'allow', saves });

test('updates and offline', { concurrency: true }, async (t) => {
  await Promise.all([
    t.test('works offline after the first visit', async (t) => {
      const site = await copyOfSite(t);
      const page = await open(site);
      await installed(page);
      site.close();
      await page.context().setOffline(true);
      await page.reload();
      await page.click('[data-a=quick]');
      await page.click('[data-a=qplay]');
      await until(page, () => window.FC.M);
      assert.deepEqual(page.errors, []);
    }),

    t.test('4.5.1 (one single file) updates itself and keeps its saves', async (t) => {
      const site = await copyOfSite(t);
      const now = Object.fromEntries(['index.html', 'sw.js'].map((f) => [f, readFileSync(join(site.dir, f))]));
      const old = new URL('../fixtures/site-4.5.1/', import.meta.url);
      for (const f in now) writeFileSync(join(site.dir, f), readFileSync(new URL(f + '.txt', old)));
      const page = await open(site, fixture('v4_4'));
      await showsVersion(page, '4.5.1');
      await installed(page);
      for (const f in now) writeFileSync(join(site.dir, f), now[f]);
      let loads = 0;
      page.on('load', () => loads++);
      await page.reload();
      await page.waitForSelector('#app[data-screen=home]');
      // the new worker takes over and reloads the page, once
      while (loads < 2) await page.waitForEvent('load');
      await page.waitForTimeout(1500);
      assert.equal(loads, 2);
      const caches = await page.evaluate(() => window.caches.keys());
      assert.ok(caches.length === 1 && caches[0] !== 'ttl-v4-5-1', String(caches));
      await page.context().setOffline(true);
      await page.reload();
      await page.waitForSelector('#app[data-screen=home]');
      assert.equal(await page.locator('[data-a=open]').count(), 2);
      assert.deepEqual(page.errors, []);
    }),

    t.test('a new version waits for the home screen', async (t) => {
      const site = await copyOfSite(t);
      const page = await open(site);
      await installed(page);
      await page.reload();
      await page.click('[data-a=settings]');
      site.publish('src/release.js', release('99.1'));
      await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
      await until(page, async () => (await navigator.serviceWorker.ready).waiting);
      await page.waitForTimeout(1200);
      assert.equal(await page.getAttribute('#app', 'data-screen'), 'settings');
      await page.click('[data-a=home]');
      await showsVersion(page, '99.1');
      assert.deepEqual(page.errors, []);
    }),

    t.test('a half-published version is never used', async (t) => {
      const site = await copyOfSite(t);
      const page = await open(site);
      await installed(page);
      site.publish('src/release.js', release('99.2'), { fingerprint: false });
      await page.reload();
      await page.waitForTimeout(1500);
      await page.reload();
      await page.waitForSelector('#app[data-screen=home]');
      assert.equal(await page.locator('text=99.2').count(), 0);
      site.publish('src/release.js', release('99.3'));
      await page.reload();
      await showsVersion(page, '99.3');
    }),

    t.test('a version that cannot start offers the saves, and the next one replaces it', async (t) => {
      const site = await copyOfSite(t);
      const page = await open(site, fixture('v4_4'));
      await installed(page);
      await page.reload();
      const good = readFileSync(join(site.dir, 'src/main.js'), 'utf8');
      site.publish('src/main.js', () => "throw new Error('broken on purpose');");
      await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
      await page.waitForSelector('text=broken on purpose');
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('text=Download my saved data')]);
      const saved = JSON.parse(readFileSync(await download.path(), 'utf8'));
      assert.equal(Object.keys(saved.data).filter((k) => k.startsWith('flickcup_career')).length, 2);
      site.publish('src/main.js', () => good + '\n// fixed');
      await page.reload();
      await page.waitForSelector('#app[data-screen=home]');
      assert.equal(await page.locator('[data-a=open]').count(), 2);
    }),

    t.test('a missing file shows the rescue screen', async (t) => {
      const site = await copyOfSite(t);
      rmSync(join(site.dir, 'src/ai.js'));
      const page = await openGame({ url: site.url, ready: 'text=Part of the game could not be loaded' });
      assert.equal(await page.locator('text=Download my saved data').count(), 1);
    }),
  ]);
});
