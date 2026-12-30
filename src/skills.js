/* Aim, Power and Keeping: what each level needs. */
import { S } from './store.js';
import { cr } from './settings.js';

export const AIM_LV = [0, 4, 10, 18, 28, 40];
// career goals for Aim 0..5
export const POWER_LV = [0, 40, 120, 250];
// ball touches for Power 0..3
export const KEEP_LV = [0, 10, 28, 60];
const lvOf = (v, T) => {
  let l = 0;
  for (let i = 0; i < T.length; i++) if (v >= T[i]) l = i;
  return l;
};
export const TH = (T) => {
  const m = S ? cr('lv') : 1;
  return T.map((x) => Math.round(x * m));
};
export const aimOf = (g) => lvOf(g, TH(AIM_LV)),
  powerOf = (t) => lvOf(t, TH(POWER_LV)),
  keepOf = (s) => lvOf(s, TH(KEEP_LV));
