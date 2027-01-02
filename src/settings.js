/* Reads and writes the values described in rules.js.
   cs(key) = comfort setting, cr(key) = rule of the open career.
   Scopes used by the screens: c comfort, q quick match, d draft of a new career, v view only, k skill matches;
   dk and vk are the skill match choices of the draft and of the open career. */
import { QKEY, lsSet, S, Q, SET, saveSet } from './store.js';
import { COMFORT, RULES, SKILL_RULES, CDEF, RDEF, KDEF } from './rules.js';

export function cr(k) {
  const v = S && S.rules && S.rules[k];
  return v === undefined ? RDEF[k] : v;
}
export function cs(k) {
  const v = SET.c[k];
  return v === undefined ? CDEF[k] : v;
}
function sStore(sc) {
  return sc === 'c'
    ? SET.c
    : sc === 'q'
      ? (Q.rules = Q.rules || {})
      : sc === 'k'
        ? (Q.skillRules = Q.skillRules || {})
        : sc === 'd'
          ? (draft.rules = draft.rules || {})
          : sc === 'dk'
            ? draft.skillRules
            : sc === 'vk'
              ? S.skill
              : sc === 'v'
                ? (S && S.rules) || {}
                : {};
}
const isSkillScope = (sc) => sc === 'k' || sc === 'dk' || sc === 'vk';
export function sDefs(sc) {
  return sc === 'c' ? CDEF : isSkillScope(sc) ? KDEF : RDEF;
}
export function sGet(sc, k) {
  const v = sStore(sc)[k];
  return v === undefined ? sDefs(sc)[k] : v;
}
function sPersist(sc) {
  if (sc === 'c') saveSet();
  else if (sc === 'q' || sc === 'k') lsSet(QKEY, Q);
}
export function sSet(sc, k, v) {
  if (sc === 'v' || sc === 'vk') return;
  const st = sStore(sc);
  if (v === sDefs(sc)[k]) delete st[k];
  else st[k] = v;
  sPersist(sc);
}
export function fmtV(it, v) {
  if (it.type === 'toggle') return v ? 'On' : 'Off';
  if (it.type === 'choice') {
    const o = it.opts.find((o) => o.v === v);
    return o ? o.t : String(v);
  }
  if (it.pct) return Math.round((v / it.def) * 100) + '%';
  return (it.step < 1 ? (+v).toFixed(it.step < 0.1 ? 2 : 1) : v) + (it.unit || '');
}
export function changedCount(sc, sch) {
  let n = 0;
  for (const sec of sch) for (const it of sec.items) if (!it.disabled && sGet(sc, it.k) !== it.def) n++;
  return n;
}
export let draft = null;
export function setDraft(d) {
  draft = d;
}
export function findItem(sc, k) {
  for (const sec of sc === 'c' ? COMFORT : isSkillScope(sc) ? SKILL_RULES : RULES)
    for (const it of sec.items) if (it.k === k) return it;
}
