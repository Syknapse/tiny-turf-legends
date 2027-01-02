// Plays matches between two computer teams, without a screen, and reports what happened. See docs/how-we-work.md.
//   npm run simulate -- --plays 3 --target 7 --seconds 50
//   npm run simulate -- --skill 0.9 --rival-skill 0.5       how much a stronger team wins
//   npm run simulate -- --rival src/ai-new.js               today's opponent against another version of it
//   npm run simulate -- --classic
// Counter-attacks are left out: they depend on the save statistics, which belong to the match on screen.
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as P from '../src/physics.js';
import { rateGoal } from '../src/scoring.js';
import { ruleSet } from '../src/rules.js';
import { aiChoose } from '../src/ai.js';

const MAX_SHOTS = 600; // a match that never ends is counted as unfinished

// Plays one match. sides[0] and sides[1] are { choose, skill }. Follows the turn rules of src/match/engine.js.
export function playMatch(sides, { skill = true, target = 7, plays = 1, rules = {}, kick = 0 } = {}) {
  P.applyPhys(ruleSet(rules));
  const w = P.makeWorld();
  const form = { f: Math.floor(Math.random() * P.FORMS.length), mx: Math.random() < 0.5 };
  P.resetPositions(w, form);
  const score = [0, 0];
  const goals = [];
  let turn = kick,
    left = plays,
    shots = 0,
    turns = [0, 0],
    thinking = 0;
  while (Math.max(...score) < target && shots < MAX_SHOTS) {
    if (left === plays) turns[turn]++;
    w.turnNo = ++shots;
    const before = performance.now();
    const shot = sides[turn].choose(w, turn, sides[turn].skill, skill, left - 1);
    thinking += performance.now() - before;
    w.shooter = { team: turn, i: shot.k % 4 };
    P.startLog(w, shot.k);
    Object.assign(w.b[shot.k], { vx: shot.vx, vy: shot.vy });
    for (let i = 0; i < 9 / P.DT && P.moving(w) && !w.goal; i++) P.step(w, P.DT);

    if (w.goal) {
      const team = w.goal === 1 ? 0 : 1;
      const { pts, feats } = skill ? rateGoal(w, shot.k, team, false, left - 1) : { pts: 1, feats: [] };
      const own = team !== turn;
      score[pts < 0 ? 1 - team : team] += pts;
      goals.push({ team, pts, own, play: plays - left, feats: feats.map((f) => f.f) });
      P.resetPositions(w, form);
      // the team that conceded kicks off, except after an own goal in a skill match
      turn = skill && own ? team : 1 - team;
      left = plays;
    } else {
      for (const o of w.b) o.vx = o.vy = 0;
      const ball = w.b[8],
        edge = P.BR + 4;
      ball.x = Math.max(edge, Math.min(P.FW - edge, ball.x));
      if (!(ball.x > P.ML && ball.x < P.MR)) ball.y = Math.max(edge, Math.min(P.FH - edge, ball.y));
      if (--left <= 0) {
        turn = 1 - turn;
        left = plays;
      }
    }
    w.touches = [];
  }
  return { score, goals, shots, turns, thinking, finished: Math.max(...score) >= target };
}

const numbers = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v)]));

async function work({ opts, seconds }) {
  const rival = opts.rival ? (await import(pathToFileURL(resolve(opts.rival)))).aiChoose : aiChoose;
  const A = { choose: aiChoose, skill: opts.skill },
    B = { choose: rival, skill: opts['rival-skill'] };
  const out = [];
  const end = Date.now() + seconds * 1000;
  // sides and kick-off swap all the time, so that neither gives an advantage
  for (let n = 0; Date.now() < end || n % 4; n++) {
    const swap = n % 2;
    const m = playMatch(swap ? [B, A] : [A, B], { ...opts, skill: !opts.classic, kick: (n >> 1) % 2 });
    if (swap) {
      m.score.reverse();
      m.turns.reverse();
      for (const g of m.goals) g.team = 1 - g.team;
    }
    out.push(m);
  }
  return out;
}

const pct = (n, total) => `${((100 * n) / (total || 1)).toFixed(0)}%`;
function report(matches, opts) {
  const done = matches.filter((m) => m.finished),
    n = done.length,
    wins = done.filter((m) => m.score[0] > m.score[1]).length,
    sum = (f) => done.reduce((s, m) => s + f(m), 0),
    all = done.flatMap((m) => m.goals),
    scored = all.filter((g) => !g.own);
  const mode = opts.classic ? 'classic' : `skill, ${opts.plays} play${opts.plays > 1 ? 's' : ''} per turn`;
  console.log(
    `${n} matches, ${mode}, first to ${opts.target}` + (n < matches.length ? `, ${matches.length - n} unfinished` : ''),
  );
  if (!n) return;
  const margin = 98 / Math.sqrt(n);
  console.log(
    `\nTeam A (skill ${opts.skill}) won ${((100 * wins) / n).toFixed(1)}%, give or take ${margin.toFixed(1)}`,
  );
  console.log(`Team B: skill ${opts['rival-skill']}${opts.rival ? ', ' + opts.rival : ''}`);
  for (const t of [0, 1]) {
    const mine = scored.filter((g) => g.team === t),
      pts = mine.reduce((s, g) => s + g.pts, 0);
    console.log(
      `  ${'AB'[t]}: goal in ${pct(
        mine.length,
        sum((m) => m.turns[t]),
      )} of turns, ${(pts / (mine.length || 1)).toFixed(2)} points per goal`,
    );
  }
  const short = done.filter(
    (m) => m.goals.filter((g) => !g.own && g.team === (m.score[0] > m.score[1] ? 0 : 1)).length <= 2,
  );
  console.log(`\nPer match: ${(sum((m) => m.shots) / n).toFixed(0)} shots, ${(all.length / n).toFixed(1)} goals`);
  console.log(`Won with one or two goals: ${pct(short.length, n)}`);
  console.log(`Own goals: ${pct(all.length - scored.length, all.length)} of goals`);
  console.log(`Thinking: ${(sum((m) => m.thinking) / sum((m) => m.shots)).toFixed(1)} ms per shot on this computer`);
  if (opts.classic) return;
  if (opts.plays > 1)
    console.log(
      `Scored on play ${[...Array(opts.plays).keys()].map((p) => `${p + 1}: ${pct(scored.filter((g) => g.play === p).length, scored.length)}`).join(', ')}`,
    );
  const feats = {};
  for (const g of scored) for (const f of g.feats) feats[f] = (feats[f] || 0) + 1;
  console.log('\nShare of goals with each bonus:');
  for (const [f, c] of Object.entries(feats).sort((a, b) => b[1] - a[1]))
    console.log(`  ${f.padEnd(8)} ${pct(c, scored.length)}`);
}

if (!isMainThread && workerData?.simulate) parentPort.postMessage(await work(workerData.simulate));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      classic: { type: 'boolean', default: false },
      rival: { type: 'string' },
      seconds: { type: 'string', default: '50' },
      plays: { type: 'string', default: '1' },
      target: { type: 'string' },
      skill: { type: 'string', default: '0.75' },
      'rival-skill': { type: 'string' },
    },
  });
  const { classic, rival, ...rest } = values;
  rest.target ??= classic ? '3' : '7';
  rest['rival-skill'] ??= rest.skill;
  const { seconds, ...nums } = numbers(rest);
  if (![seconds, ...Object.values(nums)].every(Number.isFinite)) throw new Error('These options take numbers');
  const opts = { ...nums, classic, rival };
  const runs = Array.from(
    { length: availableParallelism() },
    () =>
      new Promise((done, fail) =>
        new Worker(new URL(import.meta.url), { workerData: { simulate: { opts, seconds } } })
          .on('message', done)
          .on('error', fail),
      ),
  );
  report((await Promise.all(runs)).flat(), opts);
}
