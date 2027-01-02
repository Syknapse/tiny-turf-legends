/* Everything saved on the device: careers, quick-match record and settings.
   S is the open career, Q the quick-match record, SET the settings. Other modules may change what is inside them,
   but only this one replaces them. */
import { ruleSet } from './rules.js';
import { bootsToPoints } from './skill-stats.js';

export const VERSION = 5;

// storage keys keep their original names so existing saves carry over
const KEY = 'flickcup_career_v1',
  QKEY = 'flickcup_quick_v1',
  SKEY = 'flickcup_settings_v1',
  IKEY = 'flickcup_index_v1';
export { QKEY };
export let storageOK = true;
export function lsGet(k) {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : null;
  } catch (e) {
    storageOK = false;
    return null;
  }
}
export function lsSet(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch (e) {
    storageOK = false;
    return false;
  }
}
try {
  localStorage.setItem('__fc', '1');
  if (localStorage.getItem('__fc') !== '1') storageOK = false;
  localStorage.removeItem('__fc');
} catch (e) {
  storageOK = false;
}
let IDX = lsGet(IKEY) || { list: [], active: null };
if (!IDX.list.length && lsGet(KEY)) {
  IDX.list.push(KEY);
  IDX.active = KEY;
  lsSet(IKEY, IDX);
}
let curKey = IDX.active && IDX.list.includes(IDX.active) ? IDX.active : null;
// reads a career and brings it up to date; careers from before 4.5 get the default rules, locked in for good
function loadCareer(k) {
  const c = lsGet(k),
    old = c && c.club && !c.rules;
  migrate(c);
  if (old) lsSet(k, c);
  return c;
}
export let S = curKey ? loadCareer(curKey) : null;
export function useCareer(k) {
  curKey = k;
  S = loadCareer(k);
  IDX.active = k;
  lsSet(IKEY, IDX);
}
export function addCareer(data) {
  const k = KEY + '_' + Date.now() + '_' + Math.floor(Math.random() * 1e4);
  IDX.list.push(k);
  lsSet(k, data);
  useCareer(k);
  if (!S) S = migrate(data);
  return k;
}
export function deleteCareer(k) {
  try {
    localStorage.removeItem(k);
  } catch (e) {}
  IDX.list = IDX.list.filter((x) => x !== k);
  if (IDX.active === k) IDX.active = null;
  lsSet(IKEY, IDX);
  if (curKey === k) {
    S = null;
    curKey = null;
  }
}
export function careerList() {
  return IDX.list.map((k) => ({ k, c: lsGet(k) })).filter((x) => x.c && x.c.club);
}
export let Q = lsGet(QKEY) || { w: 0, l: 0, gf: 0, ga: 0 };
export let SET = lsGet(SKEY) || {};
SET.c = SET.c || {};
// before 4.5 sound and vibration were stored outside the settings list
if ('sound' in SET || 'vib' in SET) {
  if (SET.sound === false) SET.c.sound = false;
  if (SET.vib === false) SET.c.vib = false;
  delete SET.sound;
  delete SET.vib;
  lsSet(SKEY, SET);
}
export function saveSet() {
  lsSet(SKEY, SET);
}
export function save() {
  if (S && curKey) lsSet(curKey, S);
}
try {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
} catch (e) {}
export function migrate(c) {
  if (!c || !c.club) return c;
  const ms = c.matches || [];
  c.club.players.forEach((p, i) => {
    for (const k of ['goals', 'ogs', 'apps', 'shots', 'touches', 'saves', 'blocks', 'onT', 'longG']) p[k] = p[k] || 0;
    p.aw = p.aw || { boot: p.boots || 0, glove: 0, wall: 0 };
    if (p.hats == null) {
      p.hats = 0;
      for (const m of ms) {
        let n = 0;
        for (const g of m.goals) if (g.t === 0 && !g.og && g.p === i) n++;
        if (n >= 3) p.hats++;
      }
    }
  });
  c.teams = c.teams || {};
  for (const id in c.teams) {
    const t = c.teams[id];
    t.finals = t.finals || 0;
    t.sc = t.sc || {};
    t.aw = t.aw || { boot: t.boots || {}, glove: {}, wall: {} };
  }
  c.events = c.events || [];
  for (const cu of c.cups) {
    cu.via = cu.via || [];
    cu.sims = cu.sims || [];
    cu.fresh = cu.fresh || [];
    cu.left = cu.left || [];
    if (cu.status !== 'live' && !cu.final) {
      if (cu.status === 'won') {
        const r = cu.res[4];
        cu.final = { w: 'us', l: cu.opps[4], sw: r.us, sl: r.them };
      } else if (cu.res.length === 5) {
        const r = cu.res[4];
        cu.final = { w: cu.opps[4], l: 'us', sw: r.them, sl: r.us };
      } else {
        const s = cu.sims[cu.sims.length - 1];
        if (s) cu.final = s.sa > s.sb ? { w: s.a, l: s.b, sw: s.sa, sl: s.sb } : { w: s.b, l: s.a, sw: s.sb, sl: s.sa };
      }
      if (cu.final) cu.runner = cu.final.l;
    }
    if (!cu.awards && cu.boot) cu.awards = { boot: { team: cu.boot.team, p: cu.boot.p, n: cu.boot.g } };
    if (cu.top && cu.top.g != null && cu.top.n == null) cu.top.n = cu.top.g;
  }
  if (c.nem === undefined) c.nem = null;
  if (!c.rules) c.rules = ruleSet();
  // 5.0 counted goals for the awards of skill careers; 5 is the first format that counts points
  if (c.skill && !(c.v >= 5)) bootsToPoints(c);
  c.v = VERSION;
  return c;
}
export function restoreData(d) {
  const list = d.careers || (d.career ? [d.career] : []);
  let n = 0;
  for (const c of list) {
    if (!c || !c.club) continue;
    migrate(c);
    const ex = careerList().find((x) => x.c.created === c.created);
    if (ex) {
      lsSet(ex.k, c);
      if (ex.k === curKey) S = c;
    } else addCareer(c);
    n++;
  }
  if (d.quick) {
    Q = d.quick;
    lsSet(QKEY, Q);
  }
  return n;
}
