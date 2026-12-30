/* M is the match being played or watched, or null in the menus.
   M.phase: aim (your turn), bot (their turn), moving, goal, replay. */
import { cs } from '../settings.js';

export let M = null;
export function setM(m) {
  M = m;
}
// how a pull becomes a shot: read from the settings when a match starts
export let PULLPX = 92,
  POW_CURVE = 1.6,
  MIN_FRAC = 0.22;
export function applyControls() {
  PULLPX = cs('pull');
  POW_CURVE = cs('curve');
  MIN_FRAC = cs('minpull') / 100;
}
