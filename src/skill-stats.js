/* Skill careers: every statistic, worked out from the list of matches. Nothing here is stored, so a new statistic
   also covers the matches that were already played. `c` is a career, `m` a match, `g` a goal.
   A player's points are everything that changed the score because of them, so their own goals take points away and the
   four players always add up to the team's score. */
import { FEATS, scorer } from './scoring.js';

export const TRICKS = Object.keys(FEATS).filter((f) => FEATS[f].pts && !FEATS[f].plays);
// what a player is known for, once one trick stands out
export const STYLES = {
  area: 'The Cannon',
  wall: 'The Banker',
  mate: 'The Conductor',
  vfar: 'The Long Hauler',
  far: 'The Runner',
  long: 'The Sniper',
  opp: 'The Pinball',
  run: 'The Wall Crawler',
  knock: 'The Bulldozer',
  tight: 'The Angle Master',
  counter: 'The Counter-Puncher',
};
const STYLE_NEEDS = 3; // times a trick has to come off before it names a player
export const SHOW = 4; // different tricks by one player in a match

export const tricksOf = (g) => (g.feats || []).filter((f) => TRICKS.includes(f));
// goals that earned points for `team`; own goals belong to the team that loses the point
const goalsOf = (goals, team) => goals.filter((g) => scorer(g) === team && g.pts > 0);
export const bestGoal = (goals, team = 0) => goalsOf(goals, team).sort((a, b) => b.pts - a.pts)[0] || null;
export function pointsOf(goals, team = 0) {
  const n = [0, 0, 0, 0];
  for (const g of goals) if (scorer(g) === team) n[g.p] += g.pts;
  return n;
}
const top = (list) => list.reduce((best, v, i) => (v > list[best] ? i : best), 0);
export const topScorer = (goals, team = 0) => {
  const pts = pointsOf(goals, team),
    p = top(pts);
  return pts[p] > 0 ? { p, pts: pts[p] } : null;
};

/* one match, player by player. Impact = points + saves + blocks */
export function boxScore(m) {
  const pts = pointsOf(m.goals);
  return pts.map((n, i) => {
    const mine = goalsOf(m.goals, 0).filter((g) => g.p === i),
      tricks = mine.flatMap(tricksOf),
      { sv = 0, bl = 0 } = (m.st && m.st[i]) || {};
    return {
      pts: n,
      goals: mine.length,
      tricks: tricks.length,
      kinds: new Set(tricks).size,
      sv,
      bl,
      impact: n + sv + bl,
    };
  });
}
// star of the match: our player with the most impact
export function starOf(m) {
  const box = boxScore(m),
    p = top(box.map((b) => b.impact + b.pts / 100));
  return box[p].impact > 0 ? { p, ...box[p] } : null;
}
/* how the match went: the score after every goal, lead changes, the biggest gap the winner had to close,
   and the longest run of points without an answer */
export function flowOf(m) {
  const score = [[0, 0]],
    worst = [0, 0];
  let leader = -1,
    changes = 0,
    run = { team: 0, pts: 0 },
    streak = { team: -1, pts: 0 };
  for (const g of m.goals) {
    const now = score[score.length - 1].slice(),
      team = scorer(g);
    now[team] += g.pts;
    score.push(now);
    const gap = now[0] - now[1];
    worst[0] = Math.max(worst[0], -gap);
    worst[1] = Math.max(worst[1], gap);
    const ahead = gap > 0 ? 0 : gap < 0 ? 1 : -1;
    if (ahead >= 0) {
      if (leader >= 0 && ahead !== leader) changes++;
      leader = ahead;
    }
    if (g.pts < 0) streak = { team: -1, pts: 0 };
    else {
      streak = { team, pts: g.pts + (streak.team === team ? streak.pts : 0) };
      if (streak.pts > run.pts) run = streak;
    }
  }
  return { score, changes, comeback: worst[m.us > m.them ? 0 : 1], run };
}
export const isComeback = (n, target) => n >= Math.ceil(target / 2);

/* our four players over the whole career (or over the matches given) */
export function playerTotals(c, matches = c.matches) {
  const all = c.club.players.map(() => ({
    pts: 0,
    goals: 0,
    tricks: 0,
    counts: {},
    stars: 0,
    winners: 0,
    solos: 0,
    shows: 0,
    best: null, // most valuable goal, with its match
    game: null, // most points in a match
    style: null,
  }));
  for (const m of matches) {
    const star = starOf(m);
    if (star) all[star.p].stars++;
    boxScore(m).forEach((b, i) => {
      const t = all[i];
      t.pts += b.pts;
      t.goals += b.goals;
      t.tricks += b.tricks;
      if (b.pts >= c.skill.target) t.solos++;
      if (b.kinds >= SHOW) t.shows++;
      if (b.pts > 0 && (!t.game || b.pts > t.game.pts)) t.game = { pts: b.pts, m };
    });
    for (const g of goalsOf(m.goals, 0)) {
      const t = all[g.p];
      if (!t.best || g.pts > t.best.pts) t.best = { ...g, m };
      for (const f of tricksOf(g)) {
        t.counts[f] = (t.counts[f] || 0) + 1;
        // a name sticks until another trick clearly overtakes it
        if (t.counts[f] >= STYLE_NEEDS && t.counts[f] > (t.counts[t.style] || 0)) t.style = f;
      }
    }
    if (m.us > m.them) all[m.goals[m.goals.length - 1].p].winners++;
  }
  return all;
}
/* every trick: how often, by whom, and who did it first */
export function trickBook(c, matches = c.matches) {
  const book = Object.fromEntries(TRICKS.map((f) => [f, { n: 0, by: [0, 0, 0, 0], first: null }]));
  for (const m of matches)
    for (const g of goalsOf(m.goals, 0))
      for (const f of tricksOf(g)) {
        book[f].n++;
        book[f].by[g.p]++;
        book[f].first = book[f].first || { p: g.p, m };
      }
  return book;
}
// goals that used several tricks at once, by combination
export function combos(c) {
  const n = {};
  for (const m of c.matches)
    for (const g of goalsOf(m.goals, 0)) {
      const key = tricksOf(g).sort().join('+');
      if (key.includes('+')) n[key] = (n[key] || 0) + 1;
    }
  return Object.entries(n)
    .map(([key, n]) => ({ feats: key.split('+'), n }))
    .sort((a, b) => b.n - a.n || b.feats.length - a.feats.length);
}
/* what opponents did to us, player by player; all clubs or just one */
export function opponentTotals(c, id) {
  const all = {};
  for (const m of c.matches) {
    if (id && m.opp !== id) continue;
    pointsOf(m.goals, 1).forEach((pts, k) => {
      const t = (all[m.opp + k] = all[m.opp + k] || { id: m.opp, k, pts: 0, goals: 0, counts: {}, best: null });
      t.pts += pts;
      for (const g of goalsOf(m.goals, 1).filter((g) => g.p === k)) {
        t.goals++;
        if (!t.best || g.pts > t.best.pts) t.best = { ...g, m };
        for (const f of tricksOf(g)) t.counts[f] = (t.counts[f] || 0) + 1;
      }
    });
  }
  return Object.values(all).sort((a, b) => b.pts - a.pts);
}
export const favourite = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || null;

/* club records: the match or goal that holds each one; the first to reach a mark keeps it */
export function clubRecords(c, matches = c.matches) {
  const r = { goal: null, game: null, comeback: null, slip: null, run: null, comebacks: 0 };
  const beat = (k, n, rest) => {
    if (n > 0 && (!r[k] || n > r[k].n)) r[k] = { n, ...rest };
  };
  for (const m of matches) {
    const g = bestGoal(m.goals),
      t = topScorer(m.goals),
      f = flowOf(m);
    if (g) beat('goal', g.pts, { g, p: g.p, m });
    if (t) beat('game', t.pts, { p: t.p, m });
    beat(m.us > m.them ? 'comeback' : 'slip', f.comeback, { m });
    if (f.run.team === 0) beat('run', f.run.pts, { m });
    if (m.us > m.them && isComeback(f.comeback, c.skill.target)) r.comebacks++;
  }
  return r;
}
/* our numbers in one cup, for its awards: points, tricks and the best goal */
export function cupTotals(c, cup) {
  const ms = cup.res.map((r) => c.matches[r.mid - 1]),
    t = playerTotals(c, ms),
    best = bestGoal(ms.flatMap((m) => m.goals));
  return { pts: t.map((p) => p.pts), tricks: t.map((p) => p.tricks), gem: best && { p: best.p, n: best.pts } };
}
/* careers from 5.0 counted goals for the Golden Boot. Clubs keep the boots they won; the numbers become points, and
   ours go to the player with the most points */
export function bootsToPoints(c) {
  const ours = c.club.players;
  for (const cup of c.cups) {
    if (!cup.final) continue;
    const pts = cupTotals(c, cup).pts,
      p = top(pts),
      boot = cup.awards && cup.awards.boot;
    cup.top = pts[p] > 0 ? { p, n: pts[p] } : null;
    if (!boot) continue;
    if (boot.team === 'us') {
      ours[boot.p].aw.boot--;
      ours[p].aw.boot++;
      Object.assign(boot, { p, n: pts[p] });
    } else boot.n = Math.max(pts[p] + 1, boot.n * 2);
  }
}
