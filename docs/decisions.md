# Decisions

Why the rules and numbers are what they are, so that nobody changes one without knowing. Update the entry when a
decision changes; git keeps the old one. How to measure a new one is in [how-we-work.md](how-we-work.md).

## The game

| Decision                                                                        | Why                                                                                          |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Web page, no framework, no build step                                           | The phone blocks apps from outside the Play Store, and the game is small                     |
| Everything stays on the device                                                  | It must work on a plane, and careers are private                                             |
| Career first, statistics at the centre                                          | The point of the game is a sense of history: same rivals, results and scorers over the years |
| Comfort settings can change at any time; rules are fixed when a club is founded | Otherwise records from one career couldn't be compared                                       |
| An own goal counts only when the team that shot puts it in its own net          | A rebound off a defender is the attacker's goal                                              |

## Skill mode

Every goal is worth 1 point plus bonuses, listed in `src/scoring.js`.

| Decision                                                                  | Why                                                                                                                               |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| First to 7 by default, 5 to 12 to choose from                             | First to 5 was too often won with two goals. At 6 or 7 that is rare. Syk chose 7                                                  |
| A points target, not "best score after 3 goals"                           | With a goal limit, scoring an ordinary goal while behind could lose the match                                                     |
| +3 from the own area; +2 off a wall or via a teammate; +1 for most others | Rare and deliberate pays more. What happens by accident pays little                                                               |
| Off the post: a label, no points                                          | Mostly luck: it happened in 9% of goals with nobody trying, and rarely survives a slightly different aim                          |
| +1 or +2 for a long run to the ball                                       | Slightly off shots still score 75–80% of the time from close, about half from far                                                 |
| Knock-on is +1                                                            | About 8% of goals came from a pushed opponent with nobody trying                                                                  |
| An own goal costs 1 point, and the other team kicks off                   | Otherwise a team in trouble could pay 1 point and get the ball back                                                               |
| +1 for each play left unused                                              | Rewards a quick finish. Tested over about 1,900 matches: going for tricks still pays, and so does using a play to set up the next |
| The early bonus isn't a trick                                             | It says nothing about how the goal was scored, so it stays out of the trick book, nicknames and awards                            |
| Golden Boot, records and awards count points                              | In a skill career points are what wins matches. Only Aim grows with goals                                                         |
| Weak opponents (skill 0.25 or less) ignore bonuses                        | They should play simple football and be easy to read                                                                              |

**Dropped:** called shots, and a bonus for every player scoring.

## The opponent

It tries shots in a copy of the match and plays the best one. Skill changes how many it tries and how well it aims.

**It doesn't plan ahead, on purpose.** With 2 or 3 plays per turn it could use one to prepare the next. A version that
did won only about 51% of 1,353 matches against the current one, for about nine times the thinking. Syk also finds that
picking the best next shot already looks like planning.

## Current balance

Version 5.2, two equal teams of skill 0.75, 236 to 392 matches each (`npm run simulate`). Compare new results with these.

|                           | Classic, first to 3 | 1 play, first to 7 | 2 plays, first to 7 | 3 plays, first to 7 | 3 plays, first to 10 |
| ------------------------- | ------------------- | ------------------ | ------------------- | ------------------- | -------------------- |
| Turns with a goal         | 8%                  | 8%                 | 15%                 | 29%                 | 29%                  |
| Points per goal           | 1                   | 2.1                | 2.7                 | 2.9                 | 3.0                  |
| Shots per match           | 49                  | 65                 | 52                  | 37                  | 53                   |
| Goals per match           | 4.1                 | 5.6                | 4.6                 | 4.1                 | 5.8                  |
| Won with one or two goals | 21%                 | 8%                 | 27%                 | 45%                 | 7%                   |
