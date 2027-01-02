/* Settings and rules screens, built from the lists in rules.js. */
import { FEATS } from '../scoring.js';
import { esc, plural, ago } from '../util.js';
import { storageOK, S, careerList, SET } from '../store.js';
import { COMFORT, RULES, SKILL_RULES, COMFORT_PAGES } from '../rules.js';
import { sGet, fmtV, changedCount } from '../settings.js';
import { ui, crestT, SCREENS } from './core.js';
import { RELEASE } from '../release.js';

// the bonuses of skill matches, for a given number of points to win
export const howPoints = (target, plays) =>
  `<div class="card"><h3>🎯 First to ${target} points</h3><div class="muted small">Every goal is worth 1. Skill adds more, and bonuses add up. An own goal costs you 1 and the other team kicks off.</div>${Object.values(
    FEATS,
  )
    .filter((f) => f.pts && plays >= (f.plays || 1))
    .map(
      (f) =>
        `<div class="round"><span class="sp"><b>${f.label[0] + f.label.slice(1).toLowerCase()}</b><div class="muted small">${f.help}</div></span><span class="pill g">+${f.pts}</span></div>`,
    )
    .join('')}</div>`;
export function setItem(sc, it, ro) {
  const dis = it.disabled || ro,
    v = it.disabled ? it.def : sGet(sc, it.k),
    changed = !it.disabled && v !== it.def;
  let ctl;
  if (it.type === 'toggle' || it.type === 'choice') {
    const opts =
      it.type === 'toggle'
        ? [
            { v: true, t: 'On' },
            { v: false, t: 'Off' },
          ]
        : it.opts;
    ctl = `<div class="seg">${opts.map((o) => `<button ${dis ? 'disabled' : ''} class="${o.v === v ? 'on' : ''}" data-a="sv" data-sc="${sc}" data-k="${it.k}" data-v="${esc(JSON.stringify(o.v))}">${esc(o.t)}</button>`).join('')}</div>`;
  } else
    ctl = `<div class="rng"><input type="range" ${dis ? 'disabled' : ''} min="${it.min}" max="${it.max}" step="${it.step}" value="${v}" data-rng="${it.k}" data-sc="${sc}"><b id="rv_${sc}_${it.k}">${fmtV(it, v)}</b></div>`;
  return `<div class="set ${it.disabled ? 'dis' : ''}"><div class="row"><div class="sp"><b>${esc(it.label)}</b>${it.disabled ? ` <span class="pill">coming later</span>` : ''}${it.help ? `<div class="muted small">${esc(it.help)}</div>` : ''}</div>
   ${changed && !ro ? `<button class="rs" data-a="sr" data-sc="${sc}" data-k="${it.k}" title="Back to default">↺</button>` : ''}</div>${ctl}
   ${changed ? `<div class="muted small">Default: ${esc(fmtV(it, it.def))}</div>` : ''}</div>`;
}
function setSection(sc, sec, ro) {
  const ch = !ro && sec.items.some((it) => !it.disabled && sGet(sc, it.k) !== it.def);
  return `<div class="card"><div class="row"><h3 class="sp" style="margin:0">${sec.title}</h3>${ch ? `<button class="btn sm ghost" data-a="ss" data-sc="${sc}" data-sec="${sec.id}">↺ Reset</button>` : ''}</div>
   ${sec.note ? `<div class="muted small" style="margin-top:4px">${esc(sec.note)}</div>` : ''}${sec.items.map((it) => setItem(sc, it, ro)).join('')}</div>`;
}
SCREENS.settings = () => {
  const cl = careerList();
  const nav = (p, t, sub) =>
    `<button class="navc" data-a="page" data-p="${p}"><span class="sp"><b>${t}</b>${sub ? `<div class="muted small">${sub}</div>` : ''}</span><span class="chev">›</span></button>`;
  const cc = (sec) => {
    let n = 0;
    for (const id of sec) {
      const S2 = COMFORT.find((x) => x.id === id);
      for (const it of S2.items) if (sGet('c', it.k) !== it.def) n++;
    }
    return n;
  };
  return `<div class="wrap"><div class="top"><button class="back" data-a="home">&#8249;</button><h2>Settings</h2></div>
 <h4 class="onm">Comfort · change any time</h4>
 <div class="card navs">${COMFORT_PAGES.map(([p, t, secs]) => nav(p, t, cc(secs) ? `${plural(cc(secs), 'change')} from default` : 'All default')).join('')}</div>
 ${changedCount('c', COMFORT) ? `<button class="btn sm ghost" data-a="sall">↺ Reset all comfort settings</button>` : ''}
 <div class="row" style="margin:6px 0"><button class="btn sm ghost" data-a="vtest">📳 Test vibration</button></div>
 ${
   RULES.length
     ? `<h4 class="onm">Game rules</h4><div class="card navs">${nav('qrules', '⚡ Quick-match rules', changedCount('q', RULES) ? `${plural(changedCount('q', RULES), 'change')} from default` : 'All default')}${S ? nav('crules', '📜 Rules of ' + esc(S.club.name), 'Fixed for this career · view only') : ''}</div>
 <div class="muted small onm" style="margin:-4px 2px 8px">Career rules are chosen when you found a club and stay fixed for that career.</div>`
     : ''
 }
 <div class="card"><h3>☁️ Backup</h3><div class="muted">Saves every career to a small file. Tap <b>Back up now</b> and pick <b>Drive</b> from the share menu: it uploads by itself, even later if you are offline now.</div>
 <div class="muted small" style="margin:8px 0">Last backup: <b>${ago(SET.lastBackup)}</b></div>
 <button class="btn pri" data-a="share">☁️ Back up now</button>
 <button class="btn sm ghost" data-a="import">📂 Restore from a backup file</button><button class="btn sm ghost" data-a="code">📋 Backup code</button>
 <input type="file" id="impf" accept=".txt,.json,text/plain,application/json" style="display:none"></div>
 ${cl.length ? `<div class="card"><h3>Careers</h3>${cl.map(({ k, c }) => `<div class="round">${crestT({ short: c.club.short, color: c.club.color }, 'sm')}<span class="sp"><b>${esc(c.club.name)}</b><br><span class="muted small">${plural(c.matches.length, 'match', 'matches')} · ${c.cups.filter((x) => x.status === 'won').length} 🏆</span></span><button class="btn sm red" data-a="del" data-k="${esc(k)}">Delete</button></div>`).join('')}</div>` : ''}
 <div class="center small onm">Saved data: ${storageOK ? 'OK ✅' : 'blocked ⚠️'} · Version ${RELEASE}</div></div>`;
};
SCREENS.page = () => {
  const cp = COMFORT_PAGES.find((x) => x[0] === ui.p);
  if (cp)
    return `<div class="wrap"><div class="top"><button class="back" data-a="settings">&#8249;</button><h2>${cp[1]}</h2></div>${cp[2]
      .map((id) =>
        setSection(
          'c',
          COMFORT.find((x) => x.id === id),
          false,
        ),
      )
      .join('')}</div>`;
  return rulesPage(ui.p);
};
function rulesPage(p) {
  const sc = p === 'qrules' ? 'q' : p === 'newrules' ? 'd' : 'v',
    ro = sc === 'v';
  const title = sc === 'q' ? '⚡ Quick-match rules' : sc === 'd' ? '📜 Career rules' : '📜 Career rules';
  const backA = sc === 'd' ? 'backnc' : 'settings';
  const secs = RULES.map((sec) => {
    const items = sec.items.filter((it) => sc !== 'q' || !(it.career || sec.career));
    return items.length ? Object.assign({}, sec, { items }) : null;
  }).filter(Boolean);
  const n = changedCount(sc, RULES);
  const head =
    sc === 'v'
      ? `<div class="card"><b>${esc(S.club.name)}</b><div class="muted small">These rules were chosen when the club was founded and can't be changed. ${n ? `${plural(n, 'rule')} differ from the default (shown with the default underneath).` : 'All rules are the defaults.'}</div></div>`
      : sc === 'q'
        ? `<div class="card muted small">Used in quick matches only. Change them any time, for example to try out rules before starting a career.</div>`
        : `<div class="card muted small">Pick the rules for this career. Once the club is founded they are fixed. Anything you leave alone stays at the default.</div>`;
  return `<div class="wrap"><div class="top"><button class="back" data-a="${backA}">&#8249;</button><h2>${title}</h2></div>${head}
   ${ro && S.skill ? `${setSection('vk', { ...SKILL_RULES[0], title: '🎯 Skill mode' }, true)}${howPoints(S.skill.target, S.skill.plays)}` : ''}
   ${secs.map((sec) => setSection(sc, sec, ro)).join('')}
   ${!ro && n ? `<button class="btn ghost" data-a="rall" data-sc="${sc}">↺ Reset all rules to default</button>` : ''}
   ${sc === 'd' ? `<button class="btn pri" data-a="found">Found the club ⭐</button><button class="btn" data-a="backnc">‹ Back to club details</button>` : ''}</div>`;
}
