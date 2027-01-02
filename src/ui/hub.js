/* The club screen and its five tabs. */
import { featNames, resultText } from '../scoring.js';
import { ROUNDS, TEAMS, TM } from '../clubs.js';
import { AIM_LV, POWER_LV, KEEP_LV, TH, aimOf, powerOf, keepOf } from '../skills.js';
import { esc, plural } from '../util.js';
import { S } from '../store.js';
import { RULES } from '../rules.js';
import { changedCount } from '../settings.js';
import { bestGoal, nameOf, curCup, isNem } from '../career.js';
import { badge, ui, crestT, crest, pnum, stars, SCREENS } from './core.js';
import { needBackup } from '../backup.js';
import { awardsWon, goalLine, matchCard, skill, AIMC, POWC, KEEPC, awardChips, awardTile } from './parts.js';

SCREENS.hub = () => {
  const cup = curCup(),
    won = S.cups.filter((c) => c.status === 'won');
  const tot = S.matches.length,
    w = S.matches.filter((m) => m.us > m.them).length;
  let next;
  if (cup.status === 'live') {
    const o = TM(cup.opps[cup.round]),
      ts = S.teams[o.id] || { p: 0 },
      v = cup.via[cup.round],
      lines = [];
    if (v)
      lines.push(
        `Through after beating <b>${esc(TM(v.beat).name)}</b> ${resultText(v.sw, v.sl)} in the ${ROUNDS[v.round]}`,
      );
    if (isNem(o.id)) lines.push(`😈 Your nemesis. They have knocked you out ${plural(ts.elim, 'time')}.`);
    if (ts.p > 0) {
      lines.push(`Head to head: you've won ${ts.l} of ${ts.p} (${S.skill ? 'points' : 'goals'} ${ts.ga}–${ts.gf})`);
      const last = [...S.matches].reverse().find((m) => m.opp === o.id);
      if (last)
        lines.push(
          `Last meeting: ${last.us > last.them ? 'won' : 'lost'} ${resultText(last.us, last.them)}, Cup ${last.cup} ${ROUNDS[last.round]}`,
        );
      const sc = Object.entries(ts.sc).sort((a, b) => b[1] - a[1])[0];
      if (sc) lines.push(`Danger man: #${o.pl[sc[0]][1]} ${esc(o.pl[sc[0]][0])}, ${plural(sc[1], 'goal')} against you`);
    } else
      lines.push(
        cup.debut && cup.debut.includes(o.id)
          ? '🆕 Cup debutants: first time in the competition'
          : 'First ever meeting',
      );
    if (ts.cups) lines.push(`🏆 ${ts.cups}× cup winners`);
    next = `<div class="card"><h4 style="margin-top:0">Cup ${cup.no} · ${ROUNDS[cup.round]}</h4>
    <div class="row" style="margin:8px 0 10px">${crest('us')}<b>vs</b>${crestT(o)}<div class="sp"><div class="hl">${esc(o.name)}${badge(o.id)}</div><div class="muted small">Rating ${stars(o.str)}</div></div></div>
    ${lines.map((l) => `<div class="small" style="margin:5px 0">${l}</div>`).join('')}
    <button class="btn pri" data-a="play">Play the ${ROUNDS[cup.round]} ▶</button></div>`;
  } else {
    const f = cup.final;
    next = `<div class="card center">${cup.status === 'won' ? `<div style="font-size:34px">🏆</div><div class="hl">Cup ${cup.no} champions!</div>` : `<div class="hl">Out of Cup ${cup.no}</div><div class="muted">${esc(nameOf(f.w))} beat ${esc(nameOf(f.l))} ${resultText(f.sw, f.sl)} in the Final</div>`}
    ${needBackup() ? `<button class="btn gold" data-a="share">☁️ Back up your progress</button>` : ''}
    <button class="btn pri" data-a="newcup">Start Cup ${cup.no + 1} ▶</button></div>`;
  }
  const path = `<div class="card"><h3>Cup ${cup.no}: your run</h3>${ROUNDS.map((rn, r) => {
    if (r > cup.round)
      return `<div class="round"><span class="rn">${rn}</span><span class="crest sm" style="background:#dfe5eb;color:#8b97a4;border-color:#fff">?</span><span class="sp small muted">To be decided</span></div>`;
    const id = cup.opps[r],
      res = cup.res[r];
    return `<div class="round"><span class="rn">${rn}</span>${crest(id, 'sm')}<span class="sp small" style="font-weight:700">${esc(TM(id).name)}</span>${res ? `<span class="pill ${res.us > res.them ? 'w' : 'l'}">${resultText(res.us, res.them)}</span>` : '<span class="pill g">NEXT</span>'}</div>`;
  }).join('')}</div>`;
  return `<div class="wrap"><div class="top"><button class="back" data-a="home">&#8249;</button>${crest('us', 'big')}<div class="sp"><div class="hl" style="font-size:20px">${esc(S.club.name)}</div>
  <div class="muted small">Founded ${new Date(S.created).toLocaleDateString()} · ${tot} played · ${w} won${S.rules && changedCount('v', RULES) ? ` · <span data-a="page" data-p="crules" style="text-decoration:underline">custom rules</span>` : ''}${S.skill ? ` · <span data-a="page" data-p="crules" style="text-decoration:underline">🎯 Skill, first to ${S.skill.target}</span>` : ''}</div><div>${won.length ? won.map((c) => `<span title="Cup ${c.no}">🏆</span>`).join('') : '<span class="muted small">No trophies yet</span>'}</div></div></div>
  ${next}${cup.status === 'live' ? path : ''}
  <div class="tabs">${[
    ['story', '📖', 'Story'],
    ['squad', '👕', 'Squad'],
    ['cups', '🏆', 'Cups'],
    ['rivals', '⚔️', 'Rivals'],
    ['records', '📊', 'Records'],
  ]
    .map(
      (t) =>
        `<button class="tab ${ui.tab === t[0] ? 'on' : ''}" data-a="tab" data-t="${t[0]}"><i>${t[1]}</i>${t[2]}</button>`,
    )
    .join('')}</div>
  ${TABS[ui.tab]()}</div>`;
};
const TABS = {};
TABS.story = () => {
  const out = [];
  for (const c of [...S.cups].reverse()) {
    const items = S.matches
      .filter((m) => m.cup === c.no)
      .map((m) => ({ k: m.id * 2, h: matchCard(m) }))
      .concat(
        S.events
          .filter((e) => e.cup === c.no)
          .map((e, j) => ({
            k: e.mid * 2 + 1 + j * 1e-4,
            h:
              e.type === 'rep'
                ? `<div class="ev rep" data-a="replay" data-m="${e.m}" data-g="${e.g}"><div class="row"><span class="play">▶</span><div class="sp"><div class="muted small">🎬 Saved goal</div><b>${esc(e.text)}</b></div></div></div>`
                : `<div class="ev ${e.type === 'gold' ? 'gold' : ''}"><span class="small">${esc(e.text)}</span></div>`,
          })),
      )
      .sort((a, b) => b.k - a.k);
    let end = '';
    if (c.status !== 'live' && c.final) {
      const f = c.final,
        aw = awardsWon(c);
      if (c.status === 'won')
        end = `<div class="ev end"><div style="font-size:26px">🏆</div><div class="hl">Cup ${c.no} champions!</div><div class="small" style="margin-top:4px">Beat ${esc(nameOf(f.l))} ${resultText(f.sw, f.sl)} in the Final${c.top ? ` · top scorer ${esc(S.club.players[c.top.p].name)} (${c.top.n})` : ''}</div>${aw.length ? `<div class="small" style="margin-top:4px"><b>${aw.map(esc).join(' · ')}</b></div>` : ''}</div>`;
      else {
        const lr = c.res[c.res.length - 1];
        end = `<div class="ev end out"><div class="hl">Cup ${c.no}: out in the ${ROUNDS[lr.round]}</div><div class="small" style="margin-top:4px">Lost ${resultText(lr.us, lr.them)} to ${esc(TM(lr.opp).name)} · ${esc(nameOf(f.w))} went on to win the cup</div>${aw.length ? `<div class="small" style="margin-top:4px"><b>${aw.map(esc).join(' · ')}</b></div>` : ''}</div>`;
      }
    }
    const ent = [];
    if (c.debut && c.debut.length) ent.push(`Cup debut: ${c.debut.map((id) => esc(TM(id).name)).join(', ')}`);
    const back = (c.fresh || []).filter((id) => !(c.debut || []).includes(id));
    if (back.length) ent.push(`Back in the cup: ${back.map((id) => esc(TM(id).name)).join(', ')}`);
    if (c.left && c.left.length) ent.push(`Not taking part: ${c.left.map((id) => esc(TM(id).name)).join(', ')}`);
    const start = `<div class="ev start"><b>Cup ${c.no} kicks off</b> <span class="muted small">· 32 clubs</span>${ent.map((x) => `<div class="small muted" style="margin-top:3px">${x}</div>`).join('')}</div>`;
    out.push(end + items.map((i) => i.h).join('') + start);
  }
  return (
    (S.matches.length
      ? ''
      : `<div class="card muted">Your story starts with your first match. Every result, goal and milestone will be written here.</div>`) +
    `<div class="tl">${out.join('')}</div>`
  );
};
TABS.squad = () =>
  S.club.players
    .map((p, i) => {
      const chips = [`🧤 ${plural(p.saves, 'save')}`, `🛡️ ${plural(p.blocks, 'block')}`, `🎯 ${p.onT} on target`];
      if (p.longG) chips.push(`🚀 ${p.longG} long-range`);
      if (p.hats) chips.push(`🎩 ${plural(p.hats, 'hat-trick')}`);
      return `<div class="card" data-a="player" data-p="${i}"><div class="pc">${pnum(p, S.club.color)}<div class="sp"><div class="hl">${esc(p.name)}</div><div class="muted small">Shirt #${p.num}</div></div>
  <div class="center"><b style="font-size:28px">${p.goals}</b><div class="muted small">goals</div></div></div>
  ${skill('🎯', 'Aim', aimOf(p.goals), TH(AIM_LV), p.goals, 'goal', AIMC)}${skill('💪', 'Power', powerOf(p.touches), TH(POWER_LV), p.touches, 'ball touch', POWC)}${skill('🧤', 'Keeping', keepOf(p.saves), TH(KEEP_LV), p.saves, 'save', KEEPC)}
  <div class="chips">${chips.map((c) => `<span class="chip">${c}</span>`).join('')}${awardChips(p)
    .map((c) => `<span class="chip a">${c}</span>`)
    .join('')}</div></div>`;
    })
    .join('') +
  `<div class="card small muted" style="line-height:1.5"><b>🎯 Aim</b> grows with goals: a longer aim line when you pull back.<br><b>💪 Power</b> grows with ball touches (any shot where that player hits the ball): slightly stronger shots.<br><b>🧤 Keeping</b> grows with saves: a tiny bit of extra reach inside your own goal area.<br>A <b>save</b> is stopping a shot headed for your goal inside your goal area, or clearing the ball out of it on your turn. A <b>block</b> is stopping a shot headed for your goal elsewhere in your half.</div>`;
TABS.cups = () => {
  if (!S.cups.length) return '';
  const done = [...S.cups].reverse().filter((c) => c.final);
  const roll = done.length
    ? `<div class="card"><h3>🏆 Roll of honour</h3><table><tr><th>Cup</th><th style="text-align:left">Winner</th><th style="text-align:left">Runner-up</th><th>Final</th></tr>${done
        .map((c) => {
          const f = c.final;
          const nm = (id) => `<span style="${id === 'us' ? 'font-weight:900' : ''}">${esc(nameOf(id))}</span>`;
          return `<tr><td><b>${c.no}</b></td><td style="text-align:left">${nm(f.w)}</td><td style="text-align:left" class="muted">${nm(f.l)}</td><td>${resultText(f.sw, f.sl)}</td></tr>`;
        })
        .join('')}</table></div>`
    : '';
  return (
    roll +
    [...S.cups]
      .reverse()
      .map((c) => {
        const P = S.club.players,
          lr = c.res[c.res.length - 1];
        const head =
          c.status === 'won'
            ? '🏆 Champions!'
            : c.status === 'out'
              ? `Out in the ${ROUNDS[lr.round]} to ${esc(TM(lr.opp).name)}`
              : `In progress: ${ROUNDS[c.round]} next`;
        const A = c.awards || {};
        const awards = c.final
          ? `<h4>Cup awards</h4><div class="aw">
      <div class="awt ${c.final.w === 'us' ? 'us' : ''}"><div class="k">🏆 Winner</div><div class="v">${esc(nameOf(c.final.w))}</div><div class="t">beat ${esc(nameOf(c.final.l))} ${resultText(c.final.sw, c.final.sl)}</div></div>
      <div class="awt ${c.final.l === 'us' ? 'us' : ''}"><div class="k">🥈 Runner-up</div><div class="v">${esc(nameOf(c.final.l))}</div><div class="t">lost the Final</div></div>
      ${awardTile('boot', A.boot, '👟 Golden Boot · most goals', 'goal')}${awardTile('glove', A.glove, '🧤 Golden Glove · most saves', 'save')}${awardTile('wall', A.wall, '🛡️ Iron Wall · most blocks', 'block')}</div>`
          : '';
        const rows = c.res
          .map((r) => {
            const m = S.matches[r.mid - 1];
            return `<div class="round" data-a="match" data-m="${m.id}" style="flex-wrap:wrap"><span class="rn">${ROUNDS[r.round]}</span>${crest(r.opp, 'sm')}<span class="sp small"><b>${esc(TM(r.opp).name)}</b></span><span class="pill ${r.us > r.them ? 'w' : 'l'}">${resultText(r.us, r.them)}</span><div class="small" style="width:100%;color:var(--mut)">${goalLine(m)}</div></div>`;
          })
          .join('');
        const ours = c.final
          ? `<h4>Your cup</h4><div class="grid">
      <div class="stat"><b>${c.gf != null ? c.gf + '–' + c.ga : '–'}</b><span>${S.skill ? 'Points' : 'Goals'}</span></div>
      <div class="stat"><b class="nm">${c.top ? esc(P[c.top.p].name) : '–'}</b><span>Top scorer${c.top ? ' · ' + c.top.n : ''}</span></div>
      <div class="stat"><b class="nm">${c.topSv ? esc(P[c.topSv.p].name) : '–'}</b><span>Most saves${c.topSv ? ' · ' + c.topSv.n : ''}</span></div></div>`
          : '';
        const sims = c.sims.length
          ? `<h4>How the cup finished</h4>${c.sims.map((s) => `<div class="round"><span class="rn">${ROUNDS[s.round]}</span><span class="sp small">${esc(TM(s.a).name)} <b>${s.sa}–${s.sb}</b> ${esc(TM(s.b).name)}</span></div>`).join('')}`
          : '';
        return `<div class="card"><div class="row"><h3 class="sp" style="margin:0">Cup ${c.no}</h3><span class="pill ${c.status === 'won' ? 'g' : c.status === 'out' ? 'l' : ''}">${c.status === 'won' ? 'CHAMPIONS' : c.status === 'out' ? 'OUT' : 'LIVE'}</span></div>
    <div class="hl" style="margin:6px 0 4px">${head}</div>${awards}${ours}<h4>Your run</h4>${rows || '<div class="muted small">No games yet</div>'}${sims}</div>`;
      })
      .join('')
  );
};
TABS.rivals = () => {
  const met = Object.entries(S.teams)
    .filter(([, t]) => t.p > 0)
    .sort((a, b) => b[1].p - a[1].p || b[1].elim - a[1].elim);
  const tbl = met.length
    ? `<div class="card"><h3>Head to head</h3><table><tr><th>Club</th><th>Met</th><th>Won</th><th>Lost</th><th>${S.skill ? 'Points' : 'Goals'}</th><th>🏆</th></tr>${met
        .map(([id, t]) => {
          const o = TM(id);
          return `<tr data-a="rival" data-r="${id}"><td><div class="row" style="gap:8px">${crestT(o, 'sm')}<span class="small"><b>${esc(o.name)}</b>${badge(id)}</span></div></td><td>${t.p}</td><td>${t.l}</td><td>${t.w}</td><td>${t.ga}–${t.gf}</td><td>${t.cups || ''}</td></tr>`;
        })
        .join('')}</table>
  <div class="muted small" style="margin-top:8px">Won / Lost are <b>your</b> results against them (every loss is a knockout). 🏆 = cups they have won. Tap a club for the full story.</div></div>`
    : `<div class="card muted">Rivalries build up as you meet the same clubs cup after cup.</div>`;
  const nem = S.nem
    ? `<div class="card" data-a="rival" data-r="${S.nem.id}" style="background:#2b1530;color:#fff"><div class="row">${crestT(TM(S.nem.id), 'big')}<div class="sp"><div class="small" style="color:#ffb3d0;font-weight:800">😈 YOUR NEMESIS SINCE CUP ${S.nem.since}</div><div class="hl">${esc(TM(S.nem.id).name)}</div><div class="small" style="opacity:.8">Knocked you out ${plural(S.teams[S.nem.id].elim, 'time')} · you've beaten them ${plural(S.teams[S.nem.id].l, 'time')}</div></div></div></div>`
    : '';
  const clubs = TEAMS.slice().sort(
    (a, b) =>
      ((S.teams[b.id] || {}).cups || 0) - ((S.teams[a.id] || {}).cups || 0) ||
      b.str - a.str ||
      a.name.localeCompare(b.name),
  );
  const all = `<div class="card"><h3>All clubs</h3>${clubs
    .map((o) => {
      const t = S.teams[o.id] || {};
      const bits = [];
      if (t.cups) bits.push(`🏆 ${plural(t.cups, 'title')}`);
      if (t.finals) bits.push(`${plural(t.finals, 'final')}`);
      bits.push(t.p ? `met you ${plural(t.p, 'time')}` : 'never met you');
      return `<div class="round" ${t.p ? `data-a="rival" data-r="${o.id}"` : ''}>${crestT(o, 'sm')}<span class="sp"><b>${esc(o.name)}</b>${badge(o.id)}<br><span class="muted small">${bits.join(' · ')}</span></span><span class="small">${stars(o.str)}</span></div>`;
    })
    .join('')}
    <div class="muted small" style="margin-top:8px">★ rating = how well the club plays. Higher-rated clubs usually go further in the cup.</div></div>`;
  return nem + tbl + all;
};
// skill careers: points per player, the best goal and the tricks that brought points
function skillRecords() {
  const P = S.club.players,
    ours = S.matches.flatMap((m) => m.goals.filter((g) => g.t === 0 && !g.og).map((g) => ({ ...g, m }))),
    best = bestGoal(ours),
    tricks = {};
  for (const g of ours) for (const f of g.feats) tricks[f] = (tricks[f] || 0) + 1;
  const row = (name, text) => `<div class="round"><span class="rn">${name}</span><span class="sp">${text}</span></div>`;
  const list = Object.entries(tricks).sort((a, b) => b[1] - a[1]);
  return `<div class="card" id="skillrec"><h3>🎯 Skill</h3><div class="small">
   ${best ? row('Best goal', `<b>${esc(P[best.p].name)}: ${plural(best.pts, 'point')}</b> vs ${esc(TM(best.m.opp).name)} <span class="muted">(Cup ${best.m.cup})</span>${featNames(best) ? `<div class="muted">${featNames(best)}</div>` : ''}`) : ''}
   ${row(
     'Points',
     P.map((p, i) => {
       const g = ours.filter((x) => x.p === i),
         n = g.reduce((a, x) => a + x.pts, 0);
       return `${esc(p.name)} <b>${n}</b>${g.length ? ` <span class="muted">(${(n / g.length).toFixed(1)} a goal)</span>` : ''}`;
     }).join('<br>'),
   )}
   ${row('Tricks', list.map(([f, n]) => `${featNames({ feats: [f] })} <b>${n}</b>`).join('<br>') || '<span class="muted">none yet</span>')}</div></div>`;
}
TABS.records = () => {
  const P = S.club.players,
    ms = S.matches;
  if (!ms.length) return `<div class="card muted">Records will appear once you've played.</div>`;
  const bw = ms.filter((m) => m.us > m.them).sort((a, b) => b.us - b.them - (a.us - a.them) || a.id - b.id)[0];
  const bl = ms.filter((m) => m.us < m.them).sort((a, b) => b.them - b.us - (a.them - a.us) || a.id - b.id)[0];
  let st = 0,
    best = 0;
  for (const m of ms) {
    st = m.us > m.them ? st + 1 : 0;
    best = Math.max(best, st);
  }
  let cur = 0;
  for (let i = ms.length - 1; i >= 0 && ms[i].us > ms[i].them; i--) cur++;
  const opp = [];
  for (const id in S.teams) {
    const t = S.teams[id];
    for (const k in t.sc) opp.push({ o: TM(id), k: +k, g: t.sc[k] });
  }
  opp.sort((a, b) => b.g - a.g);
  let bestCup = null;
  for (const c of S.cups) {
    const cc = {};
    for (const r of c.res) {
      for (const g of S.matches[r.mid - 1].goals) if (g.t === 0 && !g.og) cc[g.p] = (cc[g.p] || 0) + 1;
    }
    for (const p in cc) if (!bestCup || cc[p] > bestCup.g) bestCup = { p: +p, g: cc[p], c: c.no };
  }
  const finals = S.cups.filter((c) => c.final && (c.final.w === 'us' || c.final.l === 'us')).length;
  const aws = (p) => p.aw.boot + p.aw.glove + p.aw.wall;
  return `<div class="card"><h3>Club leaders</h3><table><tr><th>Player</th><th>⚽</th><th>🧤</th><th>🛡️</th><th>🎯</th><th>🏅</th></tr>${P.map(
    (p) => p,
  )
    .sort((a, b) => b.goals - a.goals || b.saves - a.saves)
    .map(
      (p) =>
        `<tr><td><b>#${p.num} ${esc(p.name)}</b></td><td><b>${p.goals}</b></td><td>${p.saves}</td><td>${p.blocks}</td><td>${p.onT}</td><td>${aws(p) || ''}</td></tr>`,
    )
    .join('')}</table>
  <div class="muted small" style="margin-top:6px">⚽ goals · 🧤 saves · 🛡️ blocks · 🎯 shots on target · 🏅 cup awards</div></div>
  <div class="card"><h3>The club</h3><div class="grid">
   <div class="stat"><b>${S.cups.filter((c) => c.status === 'won').length}</b><span>Cups won</span></div>
   <div class="stat"><b>${finals}</b><span>Finals</span></div>
   <div class="stat"><b>${ms.filter((m) => m.us > m.them).length}–${ms.filter((m) => m.us < m.them).length}</b><span>Won–Lost</span></div>
   <div class="stat"><b>${ms.reduce((a, m) => a + m.us, 0)}–${ms.reduce((a, m) => a + m.them, 0)}</b><span>${S.skill ? 'Points' : 'Goals'}</span></div>
   <div class="stat"><b>${best}</b><span>Best run</span></div>
   <div class="stat"><b>${ms.filter((m) => m.them <= 0).length}</b><span>Clean sheets</span></div></div>
   <div class="muted small" style="margin-top:8px">Current winning run: ${plural(cur, 'game')}</div></div>
  <div class="card"><h3>Records</h3><div class="small">
   ${bw ? `<div class="round"><span class="rn">Biggest win</span><span class="sp">${resultText(bw.us, bw.them)} vs ${esc(TM(bw.opp).name)} <span class="muted">(Cup ${bw.cup})</span></span></div>` : ''}
   ${bl ? `<div class="round"><span class="rn">Worst defeat</span><span class="sp">${resultText(bl.us, bl.them)} vs ${esc(TM(bl.opp).name)} <span class="muted">(Cup ${bl.cup})</span></span></div>` : ''}
   ${bestCup ? `<div class="round"><span class="rn">Best cup</span><span class="sp">${esc(P[bestCup.p].name)}: ${plural(bestCup.g, 'goal')} in Cup ${bestCup.c}</span></div>` : ''}
   <div class="round"><span class="rn">Hat-tricks</span><span class="sp">${
     P.filter((p) => p.hats)
       .map((p) => `${esc(p.name)} ${p.hats}`)
       .join(', ') || '<span class="muted">none yet</span>'
   }</span></div>
   <div class="round"><span class="rn">Long-range</span><span class="sp">${
     P.filter((p) => p.longG)
       .map((p) => `${esc(p.name)} ${p.longG}`)
       .join(', ') || '<span class="muted">none yet</span>'
   }</span></div>
   <div class="round"><span class="rn">Awards</span><span class="sp">${
     P.filter((p) => aws(p))
       .map((p) => `${esc(p.name)}: ${awardChips(p).join(', ')}`)
       .join('<br>') || '<span class="muted">none yet</span>'
   }</span></div>
   <div class="round"><span class="rn">Own goals</span><span class="sp">${
     P.filter((p) => p.ogs)
       .map((p) => `${esc(p.name)} ${p.ogs}`)
       .join(', ') || '<span class="muted">none</span>'
   }</span></div></div></div>
  ${S.skill ? skillRecords() : ''}
  ${
    opp.length
      ? `<div class="card"><h3>Most feared opponents</h3><table><tr><th>Player</th><th>Goals vs you</th></tr>${opp
          .slice(0, 6)
          .map(
            (x) =>
              `<tr><td><div class="row" style="gap:8px">${crestT(x.o, 'sm')}<span>#${x.o.pl[x.k][1]} ${esc(x.o.pl[x.k][0])} <span class="muted small">${esc(x.o.name)}</span></span></div></td><td><b>${x.g}</b></td></tr>`,
          )
          .join('')}</table></div>`
      : ''
  }`;
};
