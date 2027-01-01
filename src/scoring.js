/* Skill matches: what a goal is worth. Every goal is 1 point plus the bonuses below, which add up.
   Works from the contact log kept by physics.js, so the match, the replay and the AI all agree. */
import { FW, FH, inBox } from './physics.js';

export const TARGET = 6; // from simulations: most wins take 4 or 5 goals, and very few only 2
export const FEATS = {
  area: { pts: 3, label: 'FROM OWN AREA', help: 'Shot from inside your own goal area, instead of the long shot bonus' },
  wall: { pts: 2, label: 'OFF THE WALL', help: 'The ball bounces off a wall on its way in' },
  mate: { pts: 2, label: 'VIA TEAMMATE', help: 'Two of your players touch the ball in one shot' },
  long: { pts: 1, label: 'LONG SHOT', help: 'Shot from your own half' },
  opp: { pts: 1, label: 'OFF AN OPPONENT', help: 'The ball goes in off an opponent' },
  run: { pts: 1, label: 'WALL RUN', help: 'Your player bounces off a wall, then hits the ball' },
  tight: { pts: 1, label: 'TIGHT ANGLE', help: 'Shot from out wide, close to the goal line' },
  counter: { pts: 1, label: 'COUNTER-ATTACK', help: 'Score on the turn right after you save or block a shot' },
  post: { pts: 0, label: 'OFF THE POST', help: '' },
};
const BEHIND_HALFWAY = 15; // so a kick-off is never a long shot
const TIGHT = Math.tan((60 * Math.PI) / 180); // at least 60° away from straight in front of goal

// log: contacts of this turn; k: the piece that took the shot; team: who scored.
// Returns the points and the feats, each with the log entry (`at`) where it happened.
export function rateGoal(log, k, team, afterSave) {
  const feats = [];
  const add = (f, at) => feats.push({ f, at });
  let strike = -1;
  if (k >> 2 === team) log.forEach((e, i) => e.ball && e.hit >= 0 && e.hit >> 2 === team && (strike = i));
  if (strike < 0) return { pts: 1, feats }; // own goal, or a rebound from the other team's shot: nobody aimed it

  const { x, y, hit } = log[strike];
  const toGoal = team === 0 ? y : FH - y;
  if (inBox(x, y, team)) add('area', strike);
  else if (toGoal > FH / 2 + BEHIND_HALFWAY) add('long', strike);
  if (Math.abs(x - FW / 2) > TIGHT * toGoal) add('tight', strike);
  if (afterSave) add('counter', strike);

  const own = log.findIndex((e) => e.ball && e.hit === k);
  const run = log.findIndex((e) => !e.ball);
  if (run >= 0 && own > run) add('run', run);
  if (log.some((e, i) => i < strike && e.ball && e.hit >= 0 && e.hit >> 2 === team && e.hit !== hit))
    add('mate', strike);

  const after = (what) => log.findIndex((e, i) => i > strike && e.ball && what(e.hit));
  for (const [f, what] of [
    ['wall', (h) => h === 'wall'],
    ['opp', (h) => h >= 0],
    ['post', (h) => h === 'post'],
  ]) {
    const at = after(what);
    if (at >= 0) add(f, at);
  }
  feats.sort((a, b) => a.at - b.at);
  return { pts: feats.reduce((n, { f }) => n + FEATS[f].pts, 1), feats };
}
export const featText = ({ f }) => FEATS[f].label + (FEATS[f].pts ? ` +${FEATS[f].pts}` : '');
