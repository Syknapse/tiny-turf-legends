// Shared helpers: a phone-sized browser page that records errors.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { after } from 'node:test';
import { serve } from './server.js';

export { ROOT, serve } from './server.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const site = await serve();
const browser = await chromium.launch();
after(async () => {
  await browser.close();
  site.close();
});

// Opens the game. `saves` is a localStorage dump to start from.
export async function openGame({ saves, url = site.url, serviceWorkers = 'block', ready = '[data-a=settings]' } = {}) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 808 },
    hasTouch: true,
    acceptDownloads: true,
    serviceWorkers,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  if (saves) {
    await page.goto(url + 'icon-192.png');
    await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)), saves);
  }
  await page.goto(url);
  await page.waitForSelector(ready);
  return page;
}

export const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));

export const act = (page, action, extra = '') => page.click(`#app [data-a=${action}]${extra}`);
export const until = (page, fn, arg) => page.waitForFunction(fn, arg, { polling: 50 });

export async function foundClub(page, name = 'Test Town') {
  await act(page, 'newcareer');
  await page.fill('#cname', name);
  await act(page, 'found');
}

// Plays the next career match with the AI on both sides, and returns to the club screen.
export async function autoMatch(page, speed = 25) {
  await page.evaluate((s) => Object.assign(window.FC, { auto: true, speed: s }), speed);
  await act(page, 'play');
  await page.waitForSelector('#app [data-a=hub]', { timeout: 90000 });
  await act(page, 'hub');
  await page.evaluate(() => Object.assign(window.FC, { auto: false, speed: 1 }));
}

// On our turn, sets up an open goal and scores it.
export async function scoreGoal(page) {
  await until(page, () => window.FC.M?.phase === 'aim');
  await page.evaluate(() => {
    const { b } = window.FC.M.w;
    Object.assign(b[8], { x: 170, y: 80 });
    Object.assign(b[3], { x: 170, y: 150 });
    for (const o of b)
      if (o !== b[8] && o !== b[3] && Math.abs(o.x - 170) < 45 && o.y < 190) o.x = o.x < 170 ? 40 : 300;
    window.FC.fire(3, 0, -700);
  });
}

export const TABS = ['story', 'squad', 'cups', 'rivals', 'records'];
export async function visitTabs(page) {
  for (const t of TABS) {
    await act(page, 'tab', `[data-t=${t}]`);
    await page.waitForSelector(`.tab.on[data-t=${t}]`);
  }
}
