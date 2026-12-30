/* Sound effects (all synthesised, no audio files) and vibration. */
import { cs } from './settings.js';

let AC = null,
  lastSnd = 0,
  NOISE = null;
function ac() {
  if (!cs('sound')) return null;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    if (!NOISE) {
      const n = AC.sampleRate * 2;
      NOISE = AC.createBuffer(1, n, AC.sampleRate);
      const d = NOISE.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    return AC;
  } catch (e) {
    return null;
  }
}
function env(g, t, v, a, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
// a soft body thump: falling sine + a short filtered noise knock
function thud(v, f, dl) {
  const A = ac();
  if (!A) return;
  const t = A.currentTime + (dl || 0);
  const o = A.createOscillator(),
    g = A.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.12);
  env(g, t, v, 0.004, 0.13);
  o.connect(g);
  g.connect(A.destination);
  o.start(t);
  o.stop(t + 0.2);
  const n = A.createBufferSource(),
    lp = A.createBiquadFilter(),
    gn = A.createGain();
  n.buffer = NOISE;
  lp.type = 'lowpass';
  lp.frequency.value = f * 5;
  env(gn, t, v * 0.7, 0.002, 0.045);
  n.connect(lp);
  lp.connect(gn);
  gn.connect(A.destination);
  n.start(t, Math.random() * 1.5);
  n.stop(t + 0.08);
}
// filtered noise swell: net swish, crowd roar or groan
function swell(v, f0, f1, q, att, dec, dl) {
  const A = ac();
  if (!A) return;
  const t = A.currentTime + (dl || 0);
  const n = A.createBufferSource(),
    bp = A.createBiquadFilter(),
    g = A.createGain();
  n.buffer = NOISE;
  n.loop = true;
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(f0, t);
  bp.frequency.exponentialRampToValueAtTime(f1, t + att + dec);
  env(g, t, v, att, dec);
  n.connect(bp);
  bp.connect(g);
  g.connect(A.destination);
  n.start(t, Math.random());
  n.stop(t + att + dec + 0.05);
}
const VOL = (c) => ((cs('vol') / 100) * cs(c)) / 100;
export const SFX = {
  hit(i) {
    const v = VOL('vhit');
    if (v) thud(Math.min(0.5, 0.08 + i / 1800) * v, 95 + Math.random() * 40);
  },
  kick() {
    const v = VOL('vhit');
    if (!v) return;
    thud(0.35 * v, 150);
    swell(0.06 * v, 1800, 900, 1.2, 0.005, 0.06);
  },
  goal() {
    const v = VOL('vcrowd');
    if (!v) return;
    thud(0.5 * v, 90);
    swell(0.25 * v, 3000, 1200, 0.8, 0.01, 0.35);
    swell(0.22 * v, 700, 1100, 0.6, 0.35, 1.8, 0.1);
    swell(0.12 * v, 1600, 2200, 1.5, 0.4, 1.5, 0.15);
  },
  concede() {
    const v = VOL('vcrowd');
    if (!v) return;
    thud(0.45 * v, 80);
    swell(0.18 * v, 2600, 1100, 0.8, 0.01, 0.3);
    swell(0.16 * v, 500, 220, 0.7, 0.25, 1.4, 0.1);
  },
  slowGoal() {
    const v = VOL('vcrowd');
    if (v) thud(0.4 * v, 80);
  },
  save() {
    const v = VOL('vsave');
    if (!v) return;
    thud(0.22 * v, 170);
    thud(0.07 * v, 420, 0.02);
  },
  tick() {
    const v = VOL('vhit');
    if (v) thud(0.12 * v, 260);
  },
};
// at most one collision sound every 55 ms; returns whether it played
export function hitSound(i) {
  if (i <= 40 || performance.now() - lastSnd <= 55) return false;
  SFX.hit(i);
  lastSnd = performance.now();
  return true;
}
export function vib(p, cat) {
  if (!cs('vib') || (cat && !cs('vb_' + cat)) || !navigator.vibrate) return;
  const m = cs('vstr');
  const q = (Array.isArray(p) ? p : [p]).map((x, i) => (i % 2 ? x : Math.max(6, Math.round(x * m))));
  try {
    navigator.vibrate(q);
  } catch (e) {}
}
