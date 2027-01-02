/* Pop-ups for a player, a rival club and a past match. */
import { featNames, resultText, scoreText } from '../scoring.js';
import { ROUNDS, TM } from '../clubs.js';
import { AIM_LV, POWER_LV, KEEP_LV, TH, aimOf, powerOf, keepOf } from '../skills.js';
import { esc, plural } from '../util.js';
import { S } from '../store.js';
import { bestGoal, teamState } from '../career.js';
import { badge, crestT, crest, pnum, stars, modal } from './core.js';
import { goalLine, goalTable, defLine, skill, AIMC, POWC, KEEPC, awardChips } from './parts.js';

function chart(vals, color) {
  const mx = Math.max(1, ...vals);
  return `<div class="chart">${vals.map((g) => `<div style="height:${(g / mx) * 100}%;background:${color}"><span>${g || ''}</span></div>`).join('')}</div><div class="chartx">${vals.map((g, k) => `<span>${k + 1}</span>`).join('')}</div>`;
}
export function playerModal(i) {
  const p = S.club.players[i];
  const perG = S.cups.map((c) => {
    let n = 0;
    for (const m of S.matches) if (m.cup === c.no) for (const g of m.goals) if (g.t === 0 && !g.og && g.p === i) n++;
    return n;
  });
  const perS = S.cups.map((c) => {
    let n = 0;
    for (const m of S.matches) if (m.cup === c.no && m.st) n += m.st[i].sv;
    return n;
  });
  const vict = {};
  let bm = null,
    bg = 0;
  for (const m of S.matches) {
    let c = 0;
    for (const g of m.goals)
      if (g.t === 0 && !g.og && g.p === i) {
        c++;
        vict[m.opp] = (vict[m.opp] || 0) + 1;
      }
    if (c > bg) {
      bg = c;
      bm = m;
    }
  }
  const fv = Object.entries(vict).sort((a, b) => b[1] - a[1])[0];
  const evs = S.events
    .filter((e) => e.text.includes(p.name))
    .slice(-8)
    .reverse();
  const mine = S.matches.flatMap((m) => m.goals.filter((g) => g.p === i)),
    top = bestGoal(mine);
  const aw = awardChips(p);
  modal(`<div class="pc">${pnum(p, S.club.color)}<div class="sp"><div class="hl" style="font-size:21px">${esc(p.name)}</div><div class="muted">#${p.num} · ${esc(S.club.name)}</div></div></div>
  ${aw.length ? `<div class="chips">${aw.map((c) => `<span class="chip a">${c}</span>`).join('')}</div>` : ''}
  <div class="card">${skill('🎯', 'Aim', aimOf(p.goals), TH(AIM_LV), p.goals, 'goal', AIMC)}${skill('💪', 'Power', powerOf(p.touches), TH(POWER_LV), p.touches, 'ball touch', POWC)}${skill('🧤', 'Keeping', keepOf(p.saves), TH(KEEP_LV), p.saves, 'save', KEEPC)}</div>
  <div class="grid"><div class="stat"><b>${p.goals}</b><span>Goals</span></div><div class="stat"><b>${p.apps ? (p.goals / p.apps).toFixed(2) : '–'}</b><span>Goals / game</span></div><div class="stat"><b>${p.onT}</b><span>On target</span></div>
  <div class="stat"><b>${p.saves}</b><span>Saves</span></div><div class="stat"><b>${p.blocks}</b><span>Blocks</span></div><div class="stat"><b>${p.longG}</b><span>Long-range</span></div>
  <div class="stat"><b>${p.hats}</b><span>Hat-tricks</span></div><div class="stat"><b>${p.shots ? Math.round((p.goals / p.shots) * 100) + '%' : '–'}</b><span>Conversion</span></div><div class="stat"><b>${p.ogs}</b><span>Own goals</span></div></div>
  <div class="card"><h3>Goals per cup</h3>${chart(perG, AIMC)}<h3 style="margin-top:14px">Saves per cup</h3>${chart(perS, KEEPC)}</div>
  <div class="card small">${fv ? `<div style="margin:3px 0">😈 Favourite victim: <b>${esc(TM(fv[0]).name)}</b> (${plural(fv[1], 'goal')})</div>` : ''}${bm ? `<div style="margin:3px 0">⭐ Best game: ${plural(bg, 'goal')} vs ${esc(TM(bm.opp).name)}, Cup ${bm.cup} ${ROUNDS[bm.round]}</div>` : ''}${top ? `<div style="margin:3px 0">🌟 Best goal: <b>${plural(top.pts, 'point')}</b>${featNames(top) ? ` (${featNames(top)})` : ''}</div>` : ''}<div style="margin:3px 0">🎯 ${plural(p.shots, 'shot')} taken, ${p.onT} on target</div></div>
  ${evs.length ? `<div class="card"><h3>Milestones</h3>${evs.map((e) => `<div class="small" style="margin:5px 0">${esc(e.text)} <span class="muted">· Cup ${e.cup}</span></div>`).join('')}</div>` : ''}`);
}
export function rivalModal(id) {
  const o = TM(id),
    t = S.teams[id] || teamState(id),
    ms = S.matches.filter((m) => m.opp === id).reverse();
  const awd = (k) => Object.entries((t.aw && t.aw[k]) || {}).map(([p, n]) => `#${o.pl[p][1]} ${esc(o.pl[p][0])} ×${n}`);
  const A = [
    ...awd('boot').map((x) => '👟 ' + x),
    ...awd('glove').map((x) => '🧤 ' + x),
    ...awd('wall').map((x) => '🛡️ ' + x),
  ];
  modal(`<div class="row">${crestT(o, 'big')}<div class="sp"><div class="hl" style="font-size:21px">${esc(o.name)}${badge(id)}</div><div class="muted">Rating ${stars(o.str)}</div></div></div>
  <div class="grid" style="margin-top:12px"><div class="stat"><b>${t.cups || 0}</b><span>Titles</span></div><div class="stat"><b>${t.finals || 0}</b><span>Finals</span></div><div class="stat"><b>${t.seen || 0}</b><span>Cups played</span></div>
  <div class="stat"><b>${t.p}</b><span>Met you</span></div><div class="stat"><b>${t.l}–${t.w}</b><span>Your W–L</span></div><div class="stat"><b>${t.ga}–${t.gf}</b><span>${S.skill ? 'Points' : 'Goals'}</span></div></div>
  ${t.elim ? `<div class="card small">They have knocked you out <b>${plural(t.elim, 'time')}</b>.</div>` : ''}
  <div class="card"><h3>Squad</h3>${o.pl.map((p, k) => `<div class="round"><span class="rn">#${p[1]}</span><span class="sp"><b>${esc(p[0])}</b></span><span class="small">${plural(t.sc[k] || 0, 'goal')} vs you</span></div>`).join('')}${A.length ? `<h4>Cup awards</h4><div class="small">${A.join('<br>')}</div>` : ''}</div>
  ${ms.length ? `<div class="card"><h3>Meetings</h3>${ms.map((m) => `<div class="round"><span class="rn">Cup ${m.cup} ${ROUNDS[m.round].replace('Round of ', 'R')}</span><span class="sp small">${goalLine(m)}</span><span class="pill ${m.us > m.them ? 'w' : 'l'}">${resultText(m.us, m.them)}</span></div>`).join('')}</div>` : ''}`);
}
export function matchModal(id) {
  const m = S.matches[id - 1],
    o = TM(m.opp);
  modal(`<div class="muted small">Cup ${m.cup} · ${ROUNDS[m.round]} · ${new Date(m.date).toLocaleDateString()}</div><div class="hl" style="font-size:19px;margin:6px 0">${esc(m.headline)}</div>
  <div class="row" style="justify-content:center;margin:14px 0">${crest('us', 'big')}<span class="big">${scoreText(m.us)} – ${scoreText(m.them)}</span>${crestT(o, 'big')}</div>
  <div class="card">${goalTable(m)}${defLine(m)}</div>`);
}
