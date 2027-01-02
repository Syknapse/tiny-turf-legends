/* Skill careers: the squad, records, player and rival screens, and the match report. */
import { ROUNDS, TM } from '../clubs.js';
import { AIM_LV, POWER_LV, KEEP_LV, TH, aimOf, powerOf, keepOf } from '../skills.js';
import { esc, plural } from '../util.js';
import { S } from '../store.js';
import { FEATS, featNames, resultText, scoreText } from '../scoring.js';
import {
  SHOW,
  STYLES,
  TRICKS,
  bestGoal,
  boxScore,
  clubRecords,
  combos,
  cupTotals,
  favourite,
  flowOf,
  opponentTotals,
  playerTotals,
  starOf,
  trickBook,
} from '../skill-stats.js';
import { crestT, pnum } from './core.js';
import { AIMC, KEEPC, POWC, awardChips, chart, skill } from './parts.js';

const trick = (f) => featNames({ feats: [f] });
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const avg = (a, b) => (b ? (a / b).toFixed(1) : '–');
const stat = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
const row = (name, text) => `<div class="round"><span class="rn">${name}</span><span class="sp">${text}</span></div>`;
const chips = (list, cls = '') => list.map((c) => `<span class="chip ${cls}">${c}</span>`).join('');
const where = (m) => `vs ${esc(TM(m.opp).name)} <span class="muted">(Cup ${m.cup})</span>`;
const none = '<span class="muted">none yet</span>';
const styleTag = (t) => (t.style ? `<span class="pill g">${STYLES[t.style]}</span>` : '');
const bars = (p) =>
  skill('🎯', 'Aim', aimOf(p.goals), TH(AIM_LV), p.goals, 'goal', AIMC) +
  skill('💪', 'Power', powerOf(p.touches), TH(POWER_LV), p.touches, 'ball touch', POWC) +
  skill('🧤', 'Keeping', keepOf(p.saves), TH(KEEP_LV), p.saves, 'save', KEEPC);

/* match report */
const US = '#257de0',
  THEM = '#f47230';
// the score after every goal, as two stepped lines
function flowChart(m) {
  const { score } = flowOf(m),
    { target } = S.skill,
    W = 320,
    H = 150,
    x0 = 22,
    x1 = W - 62,
    lo = Math.min(0, ...score.flat()),
    hi = Math.max(target, ...score.flat());
  const X = (i) => x0 + ((x1 - x0) * i) / (score.length - 1),
    Y = (v) => H - 10 - ((H - 24) * (v - lo)) / (hi - lo);
  const line = (t, color) => {
    let d = `M${X(0)} ${Y(0)}`;
    for (let i = 1; i < score.length; i++) d += `H${X(i).toFixed(1)}V${Y(score[i][t]).toFixed(1)}`;
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  };
  const dots = m.goals
    .map((g, i) => {
      const t = score[i + 1][0] !== score[i][0] ? 0 : 1;
      return `<circle cx="${X(i + 1).toFixed(1)}" cy="${Y(score[i + 1][t]).toFixed(1)}" r="4" fill="${t ? THEM : US}" stroke="#fff" stroke-width="2"/>`;
    })
    .join('');
  // names at the line ends, kept apart when the score is close
  const end = score[score.length - 1],
    y = end.map(Y),
    mid = (y[0] + y[1]) / 2,
    up = y[0] <= y[1] ? 0 : 1;
  if (Math.abs(y[0] - y[1]) < 15) {
    y[up] = mid - 7.5;
    y[1 - up] = mid + 7.5;
  }
  const label = (t, short) =>
    `<text x="${x1 + 9}" y="${(y[t] + 4).toFixed(1)}" class="ce">${esc(short)} ${scoreText(end[t])}</text>`;
  const rule = (v, extra = '') =>
    `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" ${extra || 'stroke="#e6ebf0"'}/><text x="${x0 - 5}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const o = TM(m.opp);
  return `<div class="keys small"><span><i style="background:${US}"></i>${esc(S.club.name)}</span><span><i style="background:${THEM}"></i>${esc(o.name)}</span></div>
  <svg class="flow" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score after every goal, ending ${resultText(m.us, m.them)}">${rule(0)}${rule(target, 'stroke="#5f6c7a" stroke-width="1.5" stroke-dasharray="6 4"')}<text x="${x0 + 3}" y="${Y(target) - 5}">${target} to win</text>${line(1, THEM)}${line(0, US)}${dots}${label(0, S.club.short)}${label(1, o.short)}</svg>`;
}
// the sentences under the chart
function flowText(m) {
  const f = flowOf(m),
    won = m.us > m.them,
    team = (t) => esc(t ? TM(m.opp).name : S.club.name),
    out = [];
  if (f.comeback >= 2) out.push(`↩️ ${team(won ? 0 : 1)} were ${f.comeback} points behind at one stage`);
  if (f.changes) out.push(`🔀 The lead changed hands ${f.changes > 1 ? f.changes + ' times' : 'once'}`);
  else if (!f.comeback) out.push(`🔒 ${team(won ? 0 : 1)} were never behind`);
  if (f.run.pts >= 3) out.push(`⚡ Best run: ${f.run.pts} points in a row by ${team(f.run.team)}`);
  return out.map((t) => `<div class="small" style="margin-top:6px">${t}</div>`).join('');
}
function boxTable(m) {
  const P = S.club.players,
    star = starOf(m),
    n = (v) => (v ? scoreText(v) : '<span class="muted">0</span>');
  const rows = boxScore(m)
    .map((b, i) => ({ ...b, i }))
    .sort((a, b) => b.impact - a.impact || b.pts - a.pts)
    .map(
      (b) =>
        `<tr><td><b>${esc(P[b.i].name)}</b>${star && star.p === b.i ? ' ⭐' : ''}</td><td><b>${n(b.pts)}</b></td><td>${n(b.goals)}</td><td>${n(b.tricks)}</td><td>${n(b.sv)}</td><td>${n(b.bl)}</td><td><b>${n(b.impact)}</b></td></tr>`,
    )
    .join('');
  return `<table class="box"><tr><th>Player</th><th>Pts</th><th>⚽</th><th>🪄</th><th>🧤</th><th>🛡️</th><th>Impact</th></tr>${rows}</table>
  <div class="muted small" style="margin-top:6px">⚽ goals · 🪄 tricks · 🧤 saves · 🛡️ blocks. Impact adds points, saves and blocks; the highest is ⭐ star of the match.</div>`;
}
export const matchReport = (m) =>
  `<div class="card" id="flow"><h3>How it went</h3>${flowChart(m)}${flowText(m)}</div><div class="card" id="box"><h3>Your players</h3>${boxTable(m)}</div>`;
export function starLine(m) {
  const s = starOf(m);
  if (!s) return '';
  const did = [
    s.pts && plural(s.pts, 'point').replace('-', '−'),
    s.sv && plural(s.sv, 'save'),
    s.bl && plural(s.bl, 'block'),
  ];
  return `<div class="small" style="margin-top:6px">⭐ <b>${esc(S.club.players[s.p].name)}</b>: ${did.filter(Boolean).join(', ')}</div>`;
}

/* squad */
export function skillSquad() {
  const T = playerTotals(S);
  return (
    S.club.players
      .map((p, i) => {
        const t = T[i];
        const list = [
          `📊 ${avg(t.pts, p.apps)} a match`,
          `⚽ ${plural(t.goals, 'goal')}`,
          `🪄 ${plural(t.tricks, 'trick')}`,
        ];
        if (t.stars) list.push(`⭐ ${t.stars}× star`);
        if (t.best) list.push(`🌟 best goal ${t.best.pts}`);
        if (t.winners) list.push(`🏁 ${plural(t.winners, 'match winner')}`);
        list.push(`🧤 ${plural(p.saves, 'save')}`, `🛡️ ${plural(p.blocks, 'block')}`);
        return `<div class="card" data-a="player" data-p="${i}"><div class="pc">${pnum(p, S.club.color)}<div class="sp"><div class="hl">${esc(p.name)}</div><div class="muted small">Shirt #${p.num}</div>${styleTag(t)}</div>
  <div class="center"><b style="font-size:28px">${scoreText(t.pts)}</b><div class="muted small">points</div></div></div>
  ${bars(p)}<div class="chips">${chips(list)}${chips(awardChips(p), 'a')}</div></div>`;
      })
      .join('') +
    `<div class="card small muted" style="line-height:1.5"><b>Points</b> are what a player's goals were worth, minus 1 for each own goal.<br><b>⭐ Star</b> of the match is the player with the most points, saves and blocks together.<br><b>🏁 Match winner</b> is the goal that reaches the winning score.<br><b>Nicknames</b> come from a player's favourite trick, once it has worked 3 times.<br><b>🎯 Aim</b> grows with goals, <b>💪 Power</b> with ball touches and <b>🧤 Keeping</b> with saves.</div>`
  );
}
/* one player, in the pop-up */
export function skillPlayer(i) {
  const p = S.club.players[i],
    t = playerTotals(S)[i],
    perCup = S.cups.map((c) => cupTotals(S, c).pts[i]),
    perSaves = S.cups.map((c) => c.res.reduce((n, r) => n + boxScore(S.matches[r.mid - 1])[i].sv, 0)),
    victims = {};
  for (const m of S.matches) victims[m.opp] = (victims[m.opp] || 0) + boxScore(m)[i].pts;
  const victim = favourite(victims),
    most = Math.max(1, ...Object.values(t.counts)),
    fact = (text) => `<div style="margin:3px 0">${text}</div>`;
  const list = Object.entries(t.counts).sort((a, b) => b[1] - a[1]);
  const style = t.style
    ? `<div class="muted small" style="margin-bottom:8px">Known as <b>${STYLES[t.style]}</b> for ${trick(t.style)}</div>`
    : '';
  return `${styleTag(t) || awardChips(p).length ? `<div class="chips">${styleTag(t)}${chips(awardChips(p), 'a')}</div>` : ''}
  <div class="card">${bars(p)}</div>
  <div class="grid">${stat(scoreText(t.pts), 'Points')}${stat(avg(t.pts, p.apps), 'Points / match')}${stat(avg(t.pts, t.goals), 'Points / goal')}
  ${stat(t.goals, 'Goals')}${stat(t.tricks, 'Tricks')}${stat(t.best ? t.best.pts : '–', 'Best goal')}
  ${stat(t.stars, 'Star of match')}${stat(t.winners, 'Match winners')}${stat(t.solos + t.shows, 'Solo & trick shows')}
  ${stat(p.saves, 'Saves')}${stat(p.blocks, 'Blocks')}${stat(p.ogs, 'Own goals')}</div>
  <div class="card"><h3>🪄 Tricks</h3>${style}${
    list
      .map(
        ([f, n]) =>
          `<div class="tb"><span>${trick(f)}</span><span class="tt"><i style="width:${(n / most) * 100}%"></i></span><b>${n}</b></div>`,
      )
      .join('') || '<div class="muted small">No tricks yet</div>'
  }</div>
  <div class="card"><h3>Points per cup</h3>${chart(perCup, AIMC)}<h3 style="margin-top:14px">Saves per cup</h3>${chart(perSaves, KEEPC)}</div>
  <div class="card small">${t.best ? fact(`🌟 Best goal: <b>${plural(t.best.pts, 'point')}</b> ${where(t.best.m)}${featNames(t.best) ? `<div class="muted">${featNames(t.best)}</div>` : ''}`) : ''}${t.game ? fact(`📈 Best match: <b>${plural(t.game.pts, 'point')}</b> ${where(t.game.m)}, ${ROUNDS[t.game.m.round]}`) : ''}${victim && victim[1] > 0 ? fact(`😈 Favourite victim: <b>${esc(TM(victim[0]).name)}</b> (${plural(victim[1], 'point')})`) : ''}${fact(`🎯 ${plural(p.shots, 'shot')} taken, ${p.onT} on target, ${avg(t.pts * 10, p.shots)} points for every 10 shots`)}</div>`;
}

/* records */
function trickCard() {
  const P = S.club.players,
    book = trickBook(S),
    found = TRICKS.filter((f) => book[f].n).length,
    mixed = combos(S);
  const line = (f) => {
    const b = book[f],
      best = b.by.indexOf(Math.max(...b.by));
    return `<div class="round ${b.n ? '' : 'todo'}"><span class="sp"><b>${b.n ? cap(trick(f)) : '🔒 ' + cap(trick(f))}</b><div class="muted small">${
      b.n
        ? `Most by ${esc(P[best].name)} (${b.by[best]}) · first by ${esc(P[b.first.p].name)}, Cup ${b.first.m.cup}`
        : FEATS[f].help
    }</div></span>${b.n ? `<b class="total">${b.n}</b>` : `<span class="pill g">+${FEATS[f].pts}</span>`}</div>`;
  };
  return `<div class="card" id="tricks"><h3>📖 Trick book: ${found} of ${TRICKS.length}</h3><div class="muted small">Every trick your club has scored with, and the ones still to find.</div>
  ${[...TRICKS]
    .sort((a, b) => book[b].n - book[a].n)
    .map(line)
    .join('')}
  ${
    mixed.length
      ? `<h4>Combinations · ${mixed.length} found</h4>${mixed
          .slice(0, 5)
          .map(
            (x) => `<div class="round"><span class="sp small">${featNames(x)}</span><b class="total">${x.n}</b></div>`,
          )
          .join('')}`
      : ''
  }</div>`;
}
export function skillRecords() {
  const P = S.club.players,
    ms = S.matches,
    won = ms.filter((m) => m.us > m.them),
    lost = ms.filter((m) => m.us < m.them),
    T = playerTotals(S),
    r = clubRecords(S),
    name = (p) => `<b>${esc(P[p].name)}</b>`,
    sum = (k) => ms.reduce((n, m) => n + m[k], 0),
    widest = (list) => [...list].sort((a, b) => Math.abs(b.us - b.them) - Math.abs(a.us - a.them))[0],
    each = (n) =>
      P.map((p, i) => [p, n(p, i)])
        .filter((x) => x[1])
        .map(([p, n]) => `${esc(p.name)} ${n}`)
        .join(', ') || none;
  let streak = 0,
    longest = 0,
    cupBest = null;
  for (const m of ms) {
    streak = m.us > m.them ? streak + 1 : 0;
    longest = Math.max(longest, streak);
  }
  for (const c of S.cups)
    cupTotals(S, c).pts.forEach((n, p) => {
      if (n > 0 && (!cupBest || n > cupBest.n)) cupBest = { n, p, c: c.no };
    });
  const bw = widest(won),
    bl = widest(lost),
    count = (f) => S.cups.filter(f).length;
  return `<div class="card" id="skillrec"><h3>Club leaders</h3><table class="box"><tr><th>Player</th><th>Pts</th><th>Per goal</th><th>🪄</th><th>⭐</th><th>🧤</th><th>🛡️</th></tr>${P.map(
    (p, i) => ({ p, t: T[i] }),
  )
    .sort((a, b) => b.t.pts - a.t.pts)
    .map(
      ({ p, t }) =>
        `<tr><td><b>${esc(p.name)}</b></td><td><b>${scoreText(t.pts)}</b></td><td>${avg(t.goals && t.pts, t.goals)}</td><td>${t.tricks}</td><td>${t.stars}</td><td>${p.saves}</td><td>${p.blocks}</td></tr>`,
    )
    .join('')}</table>
  <div class="muted small" style="margin-top:6px">🪄 tricks · ⭐ star of the match · 🧤 saves · 🛡️ blocks</div></div>
  <div class="card"><h3>The club</h3><div class="grid">
  ${stat(
    count((c) => c.status === 'won'),
    'Cups won',
  )}${stat(
    count((c) => c.final && (c.final.w === 'us' || c.final.l === 'us')),
    'Finals',
  )}${stat(`${won.length}–${lost.length}`, 'Won–Lost')}
  ${stat(resultText(sum('us'), sum('them')), 'Points')}${stat(avg(sum('us'), ms.length), 'Points / match')}${stat(r.comebacks, 'Comebacks')}
  ${stat(longest, 'Best run')}${stat(ms.filter((m) => m.them <= 0).length, 'Shut-outs')}${stat(
    won.filter((m) => m.them >= S.skill.target - 2).length,
    'Thrillers won',
  )}</div><div class="muted small" style="margin-top:8px">Current winning run: ${plural(streak, 'match', 'matches')}. A comeback is a win from ${Math.ceil(S.skill.target / 2)} or more points behind.</div></div>
  <div class="card"><h3>Records</h3><div class="small">
  ${r.goal ? row('Best goal', `${name(r.goal.p)}: ${plural(r.goal.n, 'point')} ${where(r.goal.m)}${featNames(r.goal.g) ? `<div class="muted">${featNames(r.goal.g)}</div>` : ''}`) : ''}
  ${r.game ? row('Best match', `${name(r.game.p)}: ${plural(r.game.n, 'point')} ${where(r.game.m)}`) : ''}
  ${cupBest ? row('Best cup', `${name(cupBest.p)}: ${plural(cupBest.n, 'point')} in Cup ${cupBest.c}`) : ''}
  ${r.run ? row('Hot streak', `${plural(r.run.n, 'point')} without reply ${where(r.run.m)}`) : ''}
  ${r.comeback ? row('Comeback', `From ${plural(r.comeback.n, 'point')} behind ${where(r.comeback.m)}`) : ''}
  ${r.slip ? row('Lead lost', `${plural(r.slip.n, 'point')} ahead ${where(r.slip.m)}`) : ''}
  ${bw ? row('Biggest win', `${resultText(bw.us, bw.them)} ${where(bw)}`) : ''}
  ${bl ? row('Worst defeat', `${resultText(bl.us, bl.them)} ${where(bl)}`) : ''}
  ${row(
    'Solo shows',
    each((p, i) => T[i].solos),
  )}
  ${row(
    'Trick shows',
    each((p, i) => T[i].shows),
  )}
  ${row(
    'Match winners',
    each((p, i) => T[i].winners),
  )}
  ${row(
    'Awards',
    P.filter((p) => awardChips(p).length)
      .map((p) => `${esc(p.name)}: ${awardChips(p).join(', ')}`)
      .join('<br>') || none,
  )}
  ${row(
    'Own goals',
    each((p) => p.ogs),
  )}</div>
  <div class="muted small" style="margin-top:8px">🔥 Solo show: one player scores ${S.skill.target} or more in a match. 🪄 Trick show: ${SHOW} different tricks by one player in a match.</div></div>
  ${trickCard()}${feared()}`;
}
function feared() {
  const list = opponentTotals(S).filter((x) => x.pts > 0);
  if (!list.length) return '';
  return `<div class="card"><h3>Most feared opponents</h3>${list
    .slice(0, 6)
    .map((x) => {
      const o = TM(x.id),
        fav = favourite(x.counts);
      return `<div class="round">${crestT(o, 'sm')}<span class="sp"><b>#${o.pl[x.k][1]} ${esc(o.pl[x.k][0])}</b><div class="muted small">${esc(o.name)}${fav ? ` · likes ${trick(fav[0])}` : ''}</div></span><span class="small"><b>${plural(x.pts, 'point')}</b></span></div>`;
    })
    .join('')}</div>`;
}

/* a rival club, in the pop-up: what each of their players has done to you */
export function rivalSquad(id) {
  const o = TM(id),
    list = opponentTotals(S, id);
  return o.pl
    .map((p, k) => {
      const t = list.find((x) => x.k === k) || { pts: 0, goals: 0 };
      return `<div class="round"><span class="rn">#${p[1]}</span><span class="sp"><b>${esc(p[0])}</b></span><span class="small">${plural(t.pts, 'point').replace('-', '−')} · ${plural(t.goals, 'goal')}</span></div>`;
    })
    .join('');
}
export function rivalFacts(id) {
  const counts = {},
    ms = S.matches.filter((m) => m.opp === id),
    goals = ms.flatMap((m) => m.goals.map((g) => ({ ...g, m }))),
    ours = bestGoal(goals),
    theirs = bestGoal(goals, 1);
  for (const t of opponentTotals(S, id)) for (const f in t.counts) counts[f] = (counts[f] || 0) + t.counts[f];
  const fav = favourite(counts),
    line = (text) => `<div style="margin:3px 0">${text}</div>`,
    goal = (g, who) =>
      `${esc(who)}, ${plural(g.pts, 'point')}${featNames(g) ? ` <span class="muted">(${featNames(g)})</span>` : ''}`;
  const out = [
    fav && line(`🪄 Their favourite trick against you: <b>${trick(fav[0])}</b> (${fav[1]})`),
    theirs && line(`😬 Their best goal: ${goal(theirs, TM(id).pl[theirs.p][0])}`),
    ours && line(`🌟 Your best goal: ${goal(ours, S.club.players[ours.p].name)}`),
  ].filter(Boolean);
  return out.length ? `<div class="card small">${out.join('')}</div>` : '';
}
export function dangerMan(id) {
  const t = opponentTotals(S, id)[0],
    o = TM(id);
  if (!t || t.pts <= 0) return '';
  const fav = favourite(t.counts);
  return `Danger player: #${o.pl[t.k][1]} ${esc(o.pl[t.k][0])}, ${plural(t.pts, 'point')} against you${fav ? `, likes ${trick(fav[0])}` : ''}`;
}
