/* Skill matches: what a goal is worth. Every goal is 1 point plus the bonuses below, which add up; an own goal costs 1.
   Works from the contact log kept by physics.js, so the match, the replay and the AI all agree. */
import { FW, FH, inBox } from './physics.js';

export const FEATS = {
  area: { pts: 3, label: 'FROM OWN AREA', help: 'Shot from inside your own goal area, instead of the long shot bonus' },
  wall: { pts: 2, label: 'OFF THE WALL', help: 'The ball bounces off a wall on its way in' },
  mate: { pts: 2, label: 'VIA TEAMMATE', help: 'Two of your players touch the ball in one shot' },
  vfar: { pts: 2, label: 'VERY LONG RUN', help: 'Your player starts more than half a pitch away from the ball' },
  far: { pts: 1, label: 'LONG RUN', help: 'Your player starts more than a third of a pitch away from the ball' },
  long: { pts: 1, label: 'LONG SHOT', help: 'Shot from your own half' },
  opp: { pts: 1, label: 'OFF AN OPPONENT', help: 'The ball goes in off an opponent' },
  run: { pts: 1, label: 'WALL RUN', help: 'Your player bounces off a wall, then hits the ball' },
  knock: { pts: 1, label: 'KNOCK-ON', help: 'Your player knocks another one, of either team, into the ball' },
  tight: {
    pts: 1,
    label: 'TIGHT ANGLE',
    help: 'Shot from out wide close to the goal line, or between two players through a gap of up to two ball widths',
  },
  counter: { pts: 1, label: 'COUNTER-ATTACK', help: 'Score on the turn right after you save or block a shot' },
  // for matches with several plays per turn; a bonus, but not a trick, so it stays out of the trick statistics
  spare: { pts: 1, label: 'PLAY TO SPARE', help: 'Score with one play of your turn left', plays: 2 },
  spare2: { pts: 2, label: '2 PLAYS TO SPARE', help: 'Score with two plays of your turn left', plays: 3 },
  post: { pts: 0, label: 'OFF THE POST', help: '' },
};
const BEHIND_HALFWAY = 15; // so a kick-off is never a long shot
const TIGHT = Math.tan((60 * Math.PI) / 180); // at least 60° away from straight in front of goal

// w: the world with the log of this shot; k: the piece that took it; team: whose goal it counts for.
// afterSave: it follows a save or block; spare: plays left in the turn.
// Returns the points and the feats, each with the log entry (`at`) where it happened.
export function rateGoal(w, k, team, afterSave, spare = 0) {
  // whoever shoots it into their own goal pays for it, whatever it bounced off on the way
  if (k >> 2 !== team) return { pts: -1, feats: [] };
  const { log, gap } = w;
  const feats = [];
  const add = (f, at) => feats.push({ f, at });
  // the shot is judged from our last touch; if we only knocked an opponent into the ball, from that one
  const first = log.findIndex((e) => e.ball && e.hit >= 0);
  let strike = first;
  log.forEach((e, i) => e.ball && e.hit >= 0 && e.hit >> 2 === team && (strike = i));
  if (strike < 0) return { pts: 1, feats };

  const { x, y, hit } = log[strike];
  const toGoal = team === 0 ? y : FH - y;
  if (inBox(x, y, team)) add('area', strike);
  else if (toGoal > FH / 2 + BEHIND_HALFWAY) add('long', strike);
  // a gap only counts when the ball goes clean through, without touching either player
  const squeeze = log.findIndex(
    (e, i) => i > strike && e.hit === 'gap' && !log.some((o, j) => j >= strike && e.pair.includes(o.hit)),
  );
  if (Math.abs(x - FW / 2) > TIGHT * toGoal) add('tight', strike);
  else if (squeeze >= 0) add('tight', squeeze);
  if (afterSave) add('counter', strike);

  const knock = log[first].hit !== k;
  const run = log.findIndex((e) => !e.ball);
  if (gap > FH / 2) add('vfar', first);
  else if (gap > FH / 3) add('far', first);
  if (run >= 0 && first > run && !knock) add('run', run);
  if (log.some((e, i) => i < strike && e.ball && e.hit >= 0 && e.hit >> 2 === team && e.hit !== hit))
    add('mate', strike);
  else if (knock) add('knock', first);

  const after = (what) => log.findIndex((e, i) => i > strike && e.ball && what(e.hit));
  for (const [f, what] of [
    ['wall', (h) => h === 'wall'],
    ['opp', (h) => h >= 0],
    ['post', (h) => h === 'post'],
  ]) {
    const at = after(what);
    if (at >= 0) add(f, at);
  }
  if (spare) add(spare > 1 ? 'spare2' : 'spare', log.length - 1);
  feats.sort((a, b) => a.at - b.at);
  return { pts: feats.reduce((n, { f }) => n + FEATS[f].pts, 1), feats };
}
// what a goal earned on top of its 1 point, or nothing
export const bonusText = (pts) => (pts > 1 ? `+${pts - 1}` : '');
export const scoreText = (n) => String(n).replace('-', '−');
// wider around a negative score, where the dash and the minus sign would run together
export const resultText = (us, them) => [us, them].map(scoreText).join(us < 0 || them < 0 ? ' – ' : '–');
// the score after the first `n` goals; in classic matches goals have no `pts` and count 1
export function scoreAfter(goals, n = goals.length) {
  const s = [0, 0];
  for (const g of goals.slice(0, n)) s[scorer(g)] += g.pts || 1;
  return s;
}
// the team whose score changes: in skill matches an own goal costs the team that scored it
export const scorer = (g) => (g.pts < 0 ? 1 - g.t : g.t);
// what made up the points of a goal, one line each
export const breakdown = (g) =>
  (g.feats || []).map((f) => ({ name: FEATS[f].label.toLowerCase(), pts: FEATS[f].pts ? `+${FEATS[f].pts}` : '' }));
export const featNames = (g) => (g.feats || []).map((f) => FEATS[f].label.toLowerCase()).join(', ');
export const featText = ({ f }) => FEATS[f].label + (FEATS[f].pts ? ` +${FEATS[f].pts}` : '');
