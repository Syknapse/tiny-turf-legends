/* Home, quick match and new club screens. */
import { $, esc, shuffle, plural, ago } from '../util.js';
import { CLUB_COLORS, NAMES } from '../clubs.js';
import { storageOK, careerList, Q, SET } from '../store.js';
import { crestT, SCREENS } from './core.js';
import { draft, setDraft, sGet } from '../settings.js';
import { RELEASE } from '../release.js';
import { SKILL_RULES } from '../rules.js';
import { howPoints, setItem } from './settings-screens.js';

SCREENS.home = () => {
  const cl = careerList();
  return `<div class="wrap" style="padding-top:44px">
 <h1>TINY TURF<br><span>LEGENDS</span></h1><div class="sub">tabletop football · 4 v 4 · career mode</div>
 ${!storageOK ? `<div class="card" style="background:#fff0c2"><b>⚠️ This browser is blocking saved data.</b><br><span class="small">Career progress may be lost when you close it.</span></div>` : ''}
 ${cl
   .map(
     ({
       k,
       c,
     }) => `<div class="card"><div class="row">${crestT({ short: c.club.short, color: c.club.color }, 'big')}<div class="sp"><div class="hl">${esc(c.club.name)}</div>${c.skill ? `<div><span class="pill skill">🎯 SKILL · first to ${c.skill.target} · ${plural(c.skill.plays, 'play')}</span></div>` : ''}<div class="muted">${c.cups.filter((x) => x.status === 'won').length} 🏆 · ${plural(c.matches.length, 'match', 'matches')} · Cup ${c.cups.length}</div></div></div>
 <button class="btn pri" data-a="open" data-k="${esc(k)}">Continue career ▶</button></div>`,
   )
   .join('')}
 <button class="btn ${cl.length ? '' : 'pri'}" data-a="newcareer">⭐ ${cl.length ? 'Start another career' : 'Start a career'}</button>
 <button class="btn" data-a="quick">⚡ Quick match</button>
 <button class="btn ghost" data-a="settings">⚙️ Settings & backup</button>
 ${cl.length ? `<div class="center small onm" style="margin-top:6px">☁️ Last backup: ${ago(SET.lastBackup)}</div>` : ''}
 <div class="center small onm" style="margin-top:22px;line-height:1.5">Pull back on one of your players and let go to shoot.<br>First to 3 goals wins.<br><span style="opacity:.6">Version ${RELEASE}</span></div></div>`;
};
// Classic or Skill, and the choices of skill matches (kept in the settings scope `sc`)
const modeCard = (mode, action, sc) =>
  `<div class="card"><h3>Game mode</h3><div class="seg">${[
    ['classic', '⚽ Classic'],
    ['skill', '🎯 Skill'],
  ]
    .map(
      ([m, t]) =>
        `<button class="${(mode || 'classic') === m ? 'on' : ''}" data-a="${action}" data-m="${m}">${t}</button>`,
    )
    .join('')}</div><div class="muted small" style="margin:8px 0">${
    mode === 'skill' ? 'Difficult goals are worth more.' : 'First to 3 goals wins.'
  }</div>${mode === 'skill' ? SKILL_RULES[0].items.map((it) => setItem(sc, it)).join('') : ''}</div>`;
const quickRecord = () => {
  const k = Q.skill || { w: 0, l: 0, pf: 0, pa: 0, best: 0 };
  return Q.mode === 'skill'
    ? `Your skill record: <b>${k.w}W – ${k.l}L</b> · points ${k.pf}–${k.pa}${k.best ? ` · best goal <b>${k.best}</b>` : ''}`
    : `Your quick match record: <b>${Q.w}W – ${Q.l}L</b> · goals ${Q.gf}–${Q.ga}`;
};
SCREENS.quick =
  () => `<div class="wrap"><div class="top"><button class="back" data-a="home">&#8249;</button><h2>Quick match</h2></div>
 ${modeCard(Q.mode, 'qmode', 'k')}
 <div class="card"><div class="muted">${quickRecord()}</div><div class="muted small" style="margin-top:4px">You face a random club. Pick how tough they play.</div></div>
 <button class="btn" data-a="qplay" data-d="1">😊 Easy</button><button class="btn" data-a="qplay" data-d="3">😐 Medium</button><button class="btn" data-a="qplay" data-d="5">😤 Hard</button>${Q.mode === 'skill' ? howPoints(sGet('k', 'target'), sGet('k', 'plays')) : ''}</div>`;
SCREENS.newcareer = () => {
  if (!draft) {
    const nm = shuffle(NAMES);
    setDraft({
      skillRules: {},
      name: '',
      color: CLUB_COLORS[0],
      pl: [0, 1, 2, 3].map((i) => ({ name: nm[i], num: [1, 4, 7, 9][i] })),
    });
  }
  return `<div class="wrap"><div class="top"><button class="back" data-a="home">&#8249;</button><h2>Found your club</h2></div>
 <div class="card"><label class="lb">Club name</label><input type="text" id="cname" maxlength="24" placeholder="e.g. Kingsbridge FC" value="${esc(draft.name)}">
 <label class="lb">Club colour</label><div>${CLUB_COLORS.map((c) => `<span class="sw ${c === draft.color ? 'on' : ''}" style="background:${c}" data-a="col" data-c="${c}"></span>`).join('')}</div></div>
 <div class="card"><h3>Your squad</h3><div class="muted small">Name your four players and give them shirt numbers. The number is shown on the piece.</div>
 ${draft.pl.map((p, i) => `<label class="lb">Player ${i + 1}</label><div class="row"><input type="number" id="pn${i}" min="0" max="99" value="${p.num}"><input type="text" id="pnm${i}" maxlength="14" value="${esc(p.name)}"></div>`).join('')}
 </div>
 ${modeCard(draft.mode, 'dmode', 'dk')}${draft.mode === 'skill' ? `<details class="how"><summary>How goals earn points</summary>${howPoints(sGet('dk', 'target'), sGet('dk', 'plays'))}</details>` : ''}
 <div class="card"><h3>📜 Career rules</h3><div class="muted small">Difficulty, progression, cup world and more. They are fixed for the whole career once the club is founded.</div>
 <div style="margin-top:8px"><b>${draft.rules && Object.keys(draft.rules).length ? `Custom · ${plural(Object.keys(draft.rules).length, 'change')} from default` : 'Default rules'}</b></div>
 <button class="btn ghost" data-a="page" data-p="newrules">⚙️ ${draft.rules && Object.keys(draft.rules).length ? 'Edit custom rules' : 'Customise rules'}</button></div>
 <button class="btn pri" data-a="found">Found the club ⭐</button></div>`;
};
export function readDraft() {
  if (!draft) return;
  const n = $('#cname');
  if (n) draft.name = n.value;
  draft.pl.forEach((p, i) => {
    const a = $('#pn' + i),
      b = $('#pnm' + i);
    if (a) p.num = a.value;
    if (b) p.name = b.value;
  });
}
