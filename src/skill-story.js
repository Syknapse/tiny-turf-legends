/* Skill careers: headlines and story entries. They only describe what happened in the match. */
import { ROUNDS } from './clubs.js';
import { featNames, resultText } from './scoring.js';
import {
  SHOW,
  STYLES,
  TRICKS,
  bestGoal,
  boxScore,
  clubRecords,
  flowOf,
  isComeback,
  playerTotals,
  topScorer,
  trickBook,
} from './skill-stats.js';
import { plural } from './util.js';

const WONDER = 5; // a goal worth this much makes the headline
const MILESTONES = [25, 50, 100, 150, 200, 300, 400, 500, 750, 1000];

// c: career, m: match, opp: the other club { name, pl }
export function skillHeadline(c, m, opp) {
  const club = c.club.name,
    { target } = c.skill,
    won = m.us > m.them,
    us = won ? 0 : 1,
    name = (p) => (won ? c.club.players[p].name : opp.pl[p][0]),
    hero = topScorer(m.goals, us),
    wonder = bestGoal(m.goals, us),
    { comeback } = flowOf(m),
    score = won ? resultText(m.us, m.them) : resultText(m.them, m.us),
    close = Math.min(m.us, m.them) >= target - 2,
    round = ROUNDS[m.round];
  const solo = hero && hero.pts >= target,
    back = isComeback(comeback, target);
  if (!won) {
    const where = m.round === 4 ? 'Final' : round;
    if (back) return `${club} let a ${comeback}-point lead slip and lose the ${where} to ${opp.name}`;
    if (solo) return `${name(hero.p)} beats ${club} alone: ${hero.pts} points in the ${where}`;
    if (wonder && wonder.pts >= WONDER) return `${name(wonder.p)}'s ${wonder.pts}-point goal knocks ${club} out`;
    if (m.us <= 0) return `${opp.name} crush ${club} in the ${where}`;
    if (close) return `So close: ${opp.name} edge ${club} ${score} in the ${where}`;
    return m.round === 4
      ? `${club} lose the Final to ${opp.name}, ${score}`
      : `${opp.name} end ${club}'s run in the ${where}`;
  }
  if (m.round === 4) {
    if (back) return `From ${comeback} points down to CHAMPIONS! ${club} win the Cup`;
    if (solo) return `${hero.pts} points from ${name(hero.p)} win the Cup for ${club}!`;
    if (wonder && wonder.pts >= WONDER)
      return `${name(wonder.p)}'s ${wonder.pts}-point goal lights up ${club}'s Cup win!`;
    return `CHAMPIONS! ${club} beat ${opp.name} ${score} in the Final`;
  }
  if (back) return `${club} come from ${comeback} points down to stun ${opp.name}`;
  if (wonder && wonder.pts >= WONDER) return `${name(wonder.p)}'s ${wonder.pts}-point wonder goal sinks ${opp.name}`;
  if (solo) return `${name(hero.p)} beats ${opp.name} alone with ${hero.pts} points`;
  if (boxScore(m)[hero.p].kinds >= SHOW) return `${name(hero.p)} puts on a trick show against ${opp.name}`;
  if (m.them <= 0) return `${club} shut out ${opp.name} ${score}`;
  if (close) return `${name(m.goals[m.goals.length - 1].p)} settles a ${score} thriller against ${opp.name}`;
  const next = ROUNDS[m.round + 1];
  return hero.pts > target / 2
    ? `${name(hero.p)} scores ${hero.pts} to send ${club} to the ${next}`
    : `${club} share the points around and reach the ${next}`;
}

// what this match adds to the story, as [text, type]; the match is already in c.matches
export function skillEvents(c, m, opp) {
  const P = c.club.players,
    earlier = c.matches.slice(0, -1),
    was = playerTotals(c, earlier),
    now = playerTotals(c),
    old = clubRecords(c, earlier),
    rec = clubRecords(c),
    bookWas = trickBook(c, earlier),
    book = trickBook(c),
    box = boxScore(m),
    out = [];
  const add = (text, type = 'gold') => out.push([text, type]);

  const fresh = TRICKS.filter((f) => book[f].n && !bookWas[f].n);
  if (fresh.length) {
    const found = TRICKS.filter((f) => book[f].n).length;
    const list = fresh.map((f) => `${featNames({ feats: [f] })} (${P[book[f].first.p].name})`).join(', ');
    add(`📖 New in the trick book: ${list}. ${found} of ${TRICKS.length} found`, 'ms');
    if (found === TRICKS.length) add(`📖 The trick book is complete! ${c.club.name} have scored with every trick`);
  }
  P.forEach((p, i) => {
    const a = was[i],
      b = now[i];
    if (!a.goals && b.goals) add(`⚽ ${p.name} (#${p.num}) scores their first points for ${c.club.name}`, 'ms');
    for (const x of MILESTONES) if (a.pts < x && b.pts >= x) add(`💯 ${p.name} reaches ${x} career points`);
    if (b.solos > a.solos)
      add(`🔥 Solo show! ${p.name} scores ${box[i].pts} points against ${opp.name}, enough to win alone`);
    if (b.shows > a.shows) add(`🪄 Trick show! ${p.name} uses ${box[i].kinds} different tricks against ${opp.name}`);
    if (b.style && b.style !== a.style)
      add(
        `🏷️ They call ${p.name} “${STYLES[b.style]}” now: ${plural(b.counts[b.style], 'goal')} with ${featNames({ feats: [b.style] })}`,
      );
  });
  const { comeback } = flowOf(m);
  if (m.us > m.them && isComeback(comeback, c.skill.target))
    add(`↩️ Comeback! ${c.club.name} were ${comeback} points behind ${opp.name} and won`);
  // records are only news once there is something to beat
  if (old.goal && rec.goal.n > old.goal.n)
    add(`🌟 Club record: a ${rec.goal.n}-point goal by ${P[rec.goal.p].name} (${featNames(rec.goal.g)})`);
  if (old.game && rec.game.n > old.game.n)
    add(`📈 Club record: ${P[rec.game.p].name} scores ${rec.game.n} points in a match`);
  return out;
}
