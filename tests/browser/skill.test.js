import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, autoMatch, openGame, until, visitTabs } from './helpers.js';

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
    pts: window.FC.M.banner.pts,
    f: window.FC.M.banner.feats,
  }));
  assert.deepEqual(m, { score: [2, 0], pts: 2, f: 'LONG SHOT +1' });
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
    return { score, turn, left, text: banner && `${banner.text} ${banner.pts}`, phase };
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
  assert.deepEqual([s.score, s.text], [[-1, 0], 'OWN GOAL -1']);
  await until(page, () => !window.FC.M.banner);
  s = await state(page);
  assert.deepEqual([s.turn, s.left, s.phase], [1, 2, 'bot']);

  // they score a long shot with a play to spare: it is replayed, and then we kick off
  await shoot(page, 7, [170, 160], [170, 210], 1100);
  await page.waitForSelector('[data-r=skip]');
  await until(page, () => window.FC.M.rp.w.goal === 2);
  await page.click('[data-r=skip]');
  await ours();
  s = await state(page);
  assert.deepEqual([s.score, s.left], [[-1, 3], 2]);

  // a plain goal is worth 1 on the last play of the turn
  await shoot(page, 3, [250, 400], [170, 270], -100);
  await ours();
  await shoot(page, 3, [170, 180], [170, 120], -700);
  await until(page, () => window.FC.M.banner);
  s = await state(page);
  assert.deepEqual([s.score, s.text], [[0, 3], 'GOAL! 1']);
  assert.deepEqual(page.errors, []);
});

test('a skill career: choices at founding, points, a saved goal, and the whole cup', async () => {
  const page = await openGame();
  await act(page, 'newcareer');
  await page.fill('#cname', 'Trick Town');
  await act(page, 'dmode', '[data-m=skill]');
  await page.$eval('[data-rng=target]', (el) => {
    el.value = 6;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await act(page, 'sv', '[data-k=plays][data-v="2"]');
  assert.equal(await page.inputValue('#cname'), 'Trick Town', 'choices do not lose what was typed');
  await act(page, 'found');
  assert.deepEqual(await page.evaluate(() => window.FC.S.skill), { target: 6, plays: 2 });

  // first goal: a long shot, saved from the replay
  await act(page, 'play');
  await until(page, () => window.FC.M.phase === 'aim');
  await shoot(page, 3, [170, 370], [170, 330], -1100);
  await page.waitForSelector('#rpsum', { timeout: 30000 });
  assert.match(
    await page.innerText('#rpsum'),
    /goal\s+1\s+long shot\s+\+1\s+play to spare\s+\+1\s+total\s+3/i,
    'the replay ends with the points',
  );
  await page.click('[data-r=save]');
  assert.ok(await page.isVisible('#rpsum'));
  await page.click('[data-r=skip]');
  assert.ok(!(await page.isVisible('#rpsum')));
  await page.evaluate(() => {
    Object.assign(window.FC, { auto: true, speed: 25 });
    if (window.FC.M.phase === 'aim') window.FC.M.phase = 'bot';
  });
  await page.waitForSelector('#app [data-a=hub]', { timeout: 90000 });
  const first = await page.evaluate(() => window.FC.S.matches[0]);
  assert.ok(Math.max(first.us, first.them) >= 6);
  assert.deepEqual([first.goals[0].pts, first.goals[0].feats], [3, ['long', 'spare']]);
  for (const g of first.goals)
    assert.equal(
      !!g.long,
      g.feats.some((f) => f === 'long' || f === 'area'),
    );
  assert.match(await page.innerText('.gt td:has(.why)'), /3\s+long shot \+1\s+play to spare \+1/);
  await act(page, 'hub');
  await page.evaluate(() => (window.FC.auto = false));
  assert.match(await page.textContent('.ev.rep'), /\(3–0\)/);
  await act(page, 'replay');
  await until(page, () => window.FC.M.fl.some((f) => f.text === 'LONG SHOT +1'));
  assert.deepEqual(await page.evaluate(() => window.FC.M.score), [3, 0]);
  await page.click('[data-r=close]');

  while (await page.locator('[data-a=play]').count()) await autoMatch(page);
  await visitTabs(page);
  await page.waitForSelector('#skillrec');
  await page.waitForSelector('#tricks');
  await act(page, 'tab', '[data-t=squad]');
  await act(page, 'player', '[data-p="3"]');
  await page.click('.modal [data-a=close]');
  await act(page, 'tab', '[data-t=story]');
  await page.locator('[data-a=match]').first().click();
  assert.equal(
    await page.locator('.modal .flow circle').count(),
    (await page.evaluate(() => window.FC.S.matches.at(-1))).goals.length,
  );
  const total = await page.$$eval('.modal #box td:nth-child(2)', (x) =>
    x.reduce((n, td) => n + +td.textContent.replace('−', '-'), 0),
  );
  assert.equal(total, await page.evaluate(() => window.FC.S.matches.at(-1).us), 'the box score adds up');
  await page.click('.modal [data-a=close]');
  await act(page, 'page', '[data-p=crules]');
  assert.ok(await page.$$eval('.seg button, .rng input', (x) => x.every((b) => b.disabled)));
  const html = await page.evaluate(() => document.body.innerText + JSON.stringify(window.FC.S.events));
  assert.ok(!/undefined|NaN/.test(html));
  await page.reload();
  assert.equal(await page.evaluate(() => window.FC.S.skill.target), 6);
  assert.match(await page.textContent('.pill.skill'), /SKILL · first to 6 · 2 plays/);
  assert.deepEqual(page.errors, []);
});

test('no Save button on the replay of an opponent’s goal', async () => {
  const page = await openGame();
  await act(page, 'newcareer');
  await page.fill('#cname', 'X');
  await act(page, 'dmode', '[data-m=skill]');
  await act(page, 'found');
  await act(page, 'play');
  await until(page, () => ['aim', 'bot'].includes(window.FC.M.phase));
  await shoot(page, 7, [170, 160], [170, 210], 1100);
  await page.waitForSelector('[data-r=skip]');
  assert.equal(await page.locator('[data-r=save]').count(), 0);
  assert.deepEqual(page.errors, []);
});
