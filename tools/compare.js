// npm run compare             plays the same careers in the last commit and in the working copy; every screen, drawing
// npm run compare -- <ref>    step and saved byte should match. Use it when a change should not be noticeable,
//                             for example that a skill mode feature leaves classic careers alone.
// Both versions get the same random numbers, the same clock and the same taps.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, serve } from '../tests/browser/server.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const ref = process.argv[2] || 'HEAD';
const MATCHES = 6;
const CASES = [
  { name: 'classic', seed: 1, rules: {} },
  { name: 'classic, other rules', seed: 2, rules: { fric: 0.8, bwall: 1.2, gw: 130, guide: 5, kick: 'alt' } },
  { name: 'skill', seed: 3, rules: {}, skill: true },
];

// runs in the page before the game: fixed randomness and clock, and a running hash of everything drawn
function freeze(seed) {
  let s = seed;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let now = 1000;
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...a) {
      super(...(a.length ? a : [1.8e12 + now]));
    }
    static now() {
      return 1.8e12 + now;
    }
  };
  performance.now = () => now;
  let queue = [];
  window.requestAnimationFrame = (f) => queue.push(f);
  window.frames_ = (n) => {
    for (let i = 0; i < n; i++) {
      now += 16;
      const due = queue;
      queue = [];
      for (const f of due) f(now);
    }
  };
  window.drawn = { hash: 0, calls: 0 };
  const note = (text) => {
    for (let i = 0; i < text.length; i++)
      window.drawn.hash = Math.imul(window.drawn.hash ^ text.charCodeAt(i), 16777619);
    window.drawn.calls++;
  };
  const show = (v) => (typeof v === 'object' ? 'object' : String(v));
  const proto = CanvasRenderingContext2D.prototype;
  for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
    if (key === 'constructor') continue;
    if (typeof d.value === 'function')
      proto[key] = function (...a) {
        note(key + a.map(show));
        return d.value.apply(this, a);
      };
    else if (d.set)
      Object.defineProperty(proto, key, {
        get: d.get,
        set(v) {
          note(key + show(v));
          d.set.call(this, v);
        },
      });
  }
}

async function play(browser, url, { seed, rules, skill }) {
  const context = await browser.newContext({ viewport: { width: 360, height: 808 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(freeze, seed);
  await page.goto(url);
  await page.waitForSelector('[data-a=settings]');

  const seen = [];
  const look = async (name) =>
    seen.push({
      name,
      ...(await page.evaluate(() => ({
        screen: [...document.querySelectorAll('#app, .modal')]
          .map((e) => e.innerHTML)
          .join('\n')
          .replace(/Version [\d.]+/g, 'Version'),
        saved: JSON.stringify(Object.entries(localStorage).sort()),
        drawn: JSON.stringify(window.drawn),
      }))),
    });
  // clicks without moving the clock
  const tap = (selector) =>
    page.evaluate((s) => {
      const e = document.querySelector(s);
      if (!e) throw new Error('Not on this screen: ' + s);
      e.click();
    }, selector);
  const has = (selector) => page.evaluate((s) => !!document.querySelector(s), selector);

  await look('home');
  for (const a of ['settings', 'quick', 'newcareer']) {
    await tap(`#app [data-a=${a}]`);
    await look(a);
    await tap('#app [data-a=home]');
  }
  await tap('[data-a=newcareer]');
  await page.evaluate(() => (document.querySelector('#cname').value = 'Same FC'));
  if (skill) await tap('#app [data-a=dmode][data-m=skill]');
  await page.evaluate(() => (document.querySelector('#cname').value = 'Same FC'));
  await tap('[data-a=found]');
  await page.evaluate((r) => Object.assign(window.FC.S.rules, r), rules);
  await look('club');

  for (let m = 1; m <= MATCHES; m++) {
    if (await has('[data-a=newcup]')) await tap('[data-a=newcup]');
    const byHand = m % 3 === 1; // these matches start with a goal of ours, and its replay is saved
    await page.evaluate((h) => Object.assign(window.FC, { auto: !h, speed: h ? 1 : 3 }), byHand);
    await tap('[data-a=play]');
    if (byHand) {
      await page.evaluate(() => {
        const { FC, frames_ } = window;
        for (let i = 0; i < 1500 && FC.M.phase !== 'aim'; i++) frames_(1);
        if (FC.M.phase !== 'aim') return;
        const { b } = FC.M.w;
        Object.assign(b[8], { x: 170, y: 80 });
        Object.assign(b[3], { x: 170, y: 150 });
        for (const o of b)
          if (o !== b[8] && o !== b[3] && Math.abs(o.x - 170) < 45 && o.y < 190) o.x = o.x < 170 ? 40 : 300;
        FC.fire(3, 0, -700);
        for (let i = 0; i < 3000 && !document.querySelector('[data-r=save]'); i++) frames_(1);
      });
      if (await has('[data-r=save]')) {
        await tap('[data-r=save]');
        await page.evaluate(() => window.frames_(600));
      }
      await look(`match ${m}, replay`);
      if (await has('[data-r=skip]')) await tap('[data-r=skip]');
      await page.evaluate(() => {
        Object.assign(window.FC, { auto: true, speed: 3 });
        if (window.FC.M?.phase === 'aim') window.FC.M.phase = 'bot';
      });
    }
    for (let i = 0; i < 400 && (await page.evaluate(() => (window.frames_(400), !!window.FC.M))); i++);
    await look(`match ${m}, result`);
    await tap('#app [data-a=hub]');
    for (const t of ['squad', 'cups', 'rivals', 'records', 'story']) {
      await tap(`#app [data-t=${t}]`);
      await look(`after match ${m}, ${t}`);
    }
  }
  const replays = await page.evaluate(() => document.querySelectorAll('#app [data-a=replay]').length);
  if (replays) {
    await tap('#app [data-a=replay]');
    await page.evaluate(() => window.frames_(1500));
    await look('saved goal');
  }
  await context.close();
  return { seen, errors, replays };
}

function firstDifference(a, b) {
  for (const [i, x] of a.seen.entries())
    for (const key of ['screen', 'saved', 'drawn']) {
      const y = b.seen[i];
      if (y && x[key] === y[key]) continue;
      if (!y) return `stopped before "${x.name}"`;
      let at = 0;
      while (at < x[key].length && x[key][at] === y[key][at]) at++;
      const cut = (s) => s.slice(Math.max(0, at - 60), at + 80).replace(/\s+/g, ' ');
      return `${key} differs at "${x.name}"\n    before: ${cut(x[key])}\n    now:    ${cut(y[key])}`;
    }
  return null;
}

const dir = mkdtempSync(join(tmpdir(), 'ttl-'));
mkdirSync(join(dir, 'site'));
execFileSync('git', ['archive', '-o', join(dir, 'site.tar'), ref], { cwd: ROOT });
execFileSync('tar', ['xf', join(dir, 'site.tar'), '-C', join(dir, 'site')]);
const [before, now, browser] = await Promise.all([serve(join(dir, 'site')), serve(ROOT), chromium.launch()]);
let different = 0;
try {
  await Promise.all(
    CASES.map(async (c) => {
      const [a, b] = await Promise.all([play(browser, before.url, c), play(browser, now.url, c)]);
      const diff = firstDifference(a, b);
      if (diff || b.errors.length) different++;
      console.log(`${c.name}: ${diff || 'IDENTICAL'} (${a.seen.length} screens, ${a.replays} saved goals)`);
      if (b.errors.length) console.log('  errors:', [...new Set(b.errors)].join('\n  '));
    }),
  );
} finally {
  await browser.close();
  before.close();
  now.close();
  rmSync(dir, { recursive: true });
}
process.exit(different ? 1 : 0);
