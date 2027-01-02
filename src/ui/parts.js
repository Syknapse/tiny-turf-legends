/* Goal lists, skill bars and award tiles shared by several screens. */
import { bonusText, featNames, resultText, scoreAfter, scorer, scoreText } from '../scoring.js';
import { ROUNDS, TM } from '../clubs.js';
import { esc, plural } from '../util.js';
import { S } from '../store.js';

export function awardsWon(c) {
  if (!c.awards) return [];
  const L = { boot: '👟 Golden Boot', glove: '🧤 Golden Glove', wall: '🛡️ Iron Wall' };
  return Object.keys(L)
    .filter((k) => c.awards[k] && c.awards[k].team === 'us')
    .map((k) => `${L[k]}: ${S.club.players[c.awards[k].p].name}`);
}
function goalTag(g) {
  return (g.long ? ' 🚀' : '') + (g.pts > 1 ? ` <span class="bonus">${bonusText(g.pts)}</span>` : '');
}
export function goalLine(m) {
  const o = TM(m.opp);
  return m.goals
    .map((g) =>
      g.t === 0
        ? g.og
          ? `<span>⚽ OG (${esc(o.pl[g.p][0])})</span>`
          : `<span>⚽ <b>${esc(S.club.players[g.p].name)}</b>${goalTag(g)}</span>`
        : `<span class="muted">${g.og ? 'OG ' + esc(S.club.players[g.p].name) : esc(o.pl[g.p][0]) + (g.pts > 1 ? goalTag({ pts: g.pts }) : '')}</span>`,
    )
    .join(' · ');
}
export function goalTable(m) {
  const o = TM(m.opp);
  const rows = m.goals
    .map((g, i) => {
      const side = scorer(g),
        why = featNames(g) && `<div class="muted small">${featNames(g)}</div>`,
        pts = g.pts ? ` <b>(${scoreText(g.pts)})</b>` : '';
      const who =
        g.t === 0
          ? g.og
            ? `OG <span class="muted">(${esc(o.pl[g.p][0])})</span>`
            : `<b>${esc(S.club.players[g.p].name)}</b>${goalTag(g)}`
          : g.og
            ? `OG <span class="muted">(${esc(S.club.players[g.p].name)})</span>`
            : `<b>${esc(o.pl[g.p][0])}</b>${goalTag(g)}`;
      return `<tr><td class="l">${side === 0 ? '⚽ ' + who + pts + why : ''}</td><td class="c">${resultText(...scoreAfter(m.goals, i + 1))}</td><td class="r">${side === 1 ? who + pts + ' ⚽' + why : ''}</td></tr>`;
    })
    .join('');
  return `<table class="gt"><tr><th>${esc(S.club.short)}</th><th></th><th>${esc(o.short)}</th></tr>${rows}</table>`;
}
export function defLine(m) {
  const P = S.club.players,
    L = [];
  const line = (icon, name, list) => {
    const x = list.filter((e) => e[1] > 0);
    if (x.length)
      L.push(
        `<div class="small" style="margin-top:6px">${icon} <b>${name}:</b> ${x.map((e) => `${esc(P[e[0]].name)} ${e[1]}`).join(', ')}</div>`,
      );
  };
  if (m.st) {
    line(
      '🧤',
      'Saves',
      m.st.map((s, i) => [i, s.sv]),
    );
    line(
      '🛡️',
      'Blocks',
      m.st.map((s, i) => [i, s.bl]),
    );
  }
  const lg = [0, 0, 0, 0];
  for (const g of m.goals) if (g.t === 0 && !g.og && g.long) lg[g.p]++;
  line(
    '🚀',
    'Long range',
    lg.map((n, i) => [i, n]),
  );
  return L.length ? `<div style="margin-top:4px">${L.join('')}</div>` : '';
}
export function matchCard(m) {
  const o = TM(m.opp),
    w = m.us > m.them;
  return `<div class="ev" data-a="match" data-m="${m.id}"><div class="muted small">Cup ${m.cup} · ${ROUNDS[m.round]}</div><div class="hl">${esc(m.headline)}</div>
  <div class="row" style="margin-top:6px"><span class="pill ${w ? 'w' : 'l'}">${w ? 'W' : 'L'} ${resultText(m.us, m.them)}</span><span class="small">vs ${esc(o.name)}</span></div>
  <div class="small" style="margin-top:6px">${goalLine(m)}</div></div>`;
}
export function skill(icon, name, l, T, val, unit, color) {
  const mx = T.length - 1,
    nx = T[l + 1],
    pct = nx != null ? Math.round(((val - T[l]) / (nx - T[l])) * 100) : 100;
  return `<div class="sk"><div class="row"><span>${icon} ${name}</span><span class="sp"></span><span>${l} / ${mx}</span></div><div class="bar"><i style="width:${pct}%;background:${color}"></i></div><div class="muted">${nx != null ? `${plural(nx - val, unit, unit === 'ball touch' ? 'ball touches' : null)} to ${name} ${l + 1}` : `Max ${name.toLowerCase()}`}</div></div>`;
}
export const AIMC = '#2f9e57',
  POWC = '#e67e22',
  KEEPC = '#2d7fd0';
export function awardChips(p) {
  const x = [];
  if (p.aw.boot) x.push(`👟 Golden Boot ×${p.aw.boot}`);
  if (p.aw.glove) x.push(`🧤 Golden Glove ×${p.aw.glove}`);
  if (p.aw.wall) x.push(`🛡️ Iron Wall ×${p.aw.wall}`);
  return x;
}
export function awardTile(k, a, title, what) {
  if (!a) return '';
  const us = a.team === 'us';
  const nm = us ? esc(S.club.players[a.p].name) : `#${TM(a.team).pl[a.p][1]} ${esc(TM(a.team).pl[a.p][0])}`;
  return `<div class="awt ${us ? 'us' : ''}"><div class="k">${title}</div><div class="v">${nm}</div><div class="t">${us ? esc(S.club.name) : esc(TM(a.team).name)} · ${plural(a.n, what)}</div></div>`;
}
