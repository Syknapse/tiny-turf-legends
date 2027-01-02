/* The screen after a match. */
import { resultText, scoreText } from '../scoring.js';
import { ROUNDS, TM } from '../clubs.js';
import { esc, ordinal } from '../util.js';
import { S } from '../store.js';
import { nameOf, curCup } from '../career.js';
import { badge, go, crestT, crest, SCREENS } from './core.js';
import { needBackup } from '../backup.js';
import { goalTable, defLine, awardTile } from './parts.js';

let post = null;
export function showPost(p) {
  post = p;
  go('post');
}
SCREENS.post = () => {
  const { m, notes, ended } = post,
    o = TM(m.opp),
    w = m.us > m.them,
    cup = curCup();
  return `<div class="wrap" style="padding-top:30px"><div class="center onm" style="font-weight:800">CUP ${m.cup} · ${ROUNDS[m.round].toUpperCase()}</div>
  <div class="center" style="font-size:32px;font-weight:900;color:${w ? 'var(--acc)' : '#fff'};margin:6px 0">${w ? (m.round === 4 ? '🏆 CHAMPIONS!' : 'VICTORY') : 'DEFEAT'}</div>
  <div class="row" style="justify-content:center;margin:12px 0;color:#fff">${crest('us', 'big')}<span class="big">${scoreText(m.us)} – ${scoreText(m.them)}</span>${crestT(o, 'big')}</div>
  <div class="card"><div class="hl">${esc(m.headline)}</div><div style="margin-top:10px">${goalTable(m)}</div>${defLine(m)}</div>
  ${notes.map((n) => `<div class="card" style="background:#fff6d8"><b>${esc(n)}</b></div>`).join('')}
  ${
    ended
      ? cupSummary(cup)
      : (() => {
          const n = TM(cup.opps[cup.round]),
            v = cup.via[cup.round];
          return `<div class="card"><h4 style="margin-top:0">Next: ${ROUNDS[cup.round]}</h4><div class="row" style="margin-top:6px">${crestT(n)}<div class="sp"><b>${esc(n.name)}</b>${badge(n.id)}${v ? `<div class="muted small">beat ${esc(TM(v.beat).name)} ${resultText(v.sw, v.sl)} to get here</div>` : ''}</div></div></div>`;
        })()
  }
  ${ended && needBackup() ? `<button class="btn gold" data-a="share">☁️ Back up your progress</button>` : ''}
  <button class="btn pri" data-a="hub">Continue ▶</button></div>`;
};
function cupSummary(c) {
  const f = c.final;
  const head =
    c.champion === 'us'
      ? `<div class="center" style="font-size:40px">🏆</div><div class="center"><div class="hl">${esc(S.club.name)} win Cup ${c.no}!</div><div class="muted small">Trophy #${S.cups.filter((x) => x.status === 'won').length} in the club's history</div></div>`
      : `<div class="hl">Out in the ${ROUNDS[c.res.length - 1]}</div>${c.sims.map((s) => `<div class="small muted" style="margin-top:3px">${ROUNDS[s.round]}: ${esc(TM(s.a).name)} ${s.sa}–${s.sb} ${esc(TM(s.b).name)}</div>`).join('')}<div style="margin-top:6px">🏆 <b>${esc(nameOf(f.w))}</b> won the cup${f.w !== 'us' && S.teams[f.w].cups > 1 ? ` (their ${ordinal(S.teams[f.w].cups)} title)` : ''}</div>`;
  const A = c.awards || {};
  return `<div class="card">${head}<h4>Cup awards</h4><div class="aw">${awardTile('boot', A.boot, '👟 Golden Boot', 'goal')}${awardTile('glove', A.glove, '🧤 Golden Glove', 'save')}${awardTile('wall', A.wall, '🛡️ Iron Wall', 'block')}</div></div>`;
}
