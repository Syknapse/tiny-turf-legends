// npm run screenshots -- <folder> [save]    pictures of the main screens at phone size, to look at after a visual change
// `save` is one of tests/fixtures (v5_0 by default). Without a folder they go to screenshots/, which git ignores.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, serve } from '../tests/browser/server.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const [folder = join(ROOT, 'screenshots'), save = 'v5_0'] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const saves = JSON.parse(readFileSync(join(ROOT, `tests/fixtures/${save}.json`), 'utf8'));
const site = await serve();
const browser = await chromium.launch();
const errors = [];

async function open() {
  const context = await browser.newContext({
    viewport: { width: 360, height: 808 },
    deviceScaleFactor: 2,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(site.url + 'icon-192.png');
  await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)), saves);
  await page.goto(site.url);
  await page.waitForSelector('[data-a=settings]');
  return page;
}
const shot = (page, name) => page.screenshot({ path: join(folder, name + '.png'), fullPage: true });
const tap = (page, action, extra = '') => page.locator(`#app [data-a=${action}]${extra}`).first().click();

async function menus() {
  const page = await open();
  await shot(page, 'home');
  for (const a of ['quick', 'newcareer', 'settings']) {
    await tap(page, a);
    await shot(page, a);
    await tap(page, 'home');
  }
}
async function career(i, key) {
  const page = await open();
  await tap(page, 'open', `[data-k="${key}"]`);
  for (const t of ['story', 'squad', 'cups', 'rivals', 'records']) {
    await tap(page, 'tab', `[data-t=${t}]`);
    await shot(page, `career${i}-${t}`);
  }
}
async function match() {
  const page = await open();
  await tap(page, 'quick');
  await tap(page, 'qplay');
  await page.waitForFunction(() => window.FC.M?.phase === 'aim', null, { timeout: 60000 });
  await page.screenshot({ path: join(folder, 'match.png') });
  await page.evaluate(() => {
    Object.assign(window.FC, { auto: true, speed: 25 });
    window.FC.M.phase = 'bot';
  });
  await page.waitForFunction(() => !window.FC.M, null, { timeout: 90000 });
  await shot(page, 'match-result');
}
await Promise.all([menus(), match(), ...JSON.parse(saves.flickcup_index_v1).list.map((key, i) => career(i + 1, key))]);
await browser.close();
site.close();
console.log(`Pictures in ${folder}`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
