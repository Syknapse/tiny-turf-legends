# Ideas for new ways to play

Modes that reuse what the game already has: the same pitch, physics and pull-back shot. Nothing here is decided or
promised.

We go through the ideas one by one. For each: a reminder of the idea, then what Syk thinks of it, then we develop it
together and write it down here.

## Exploring now

### Squad with traits

**Being developed now.**

Each player becomes a type: a heavy defender that's hard to shift, a light winger that flies but bounces off everything,
a playmaker whose passes earn bonus plays. Picking your four, and your formation, becomes a decision before kick-off.

#### Syk's direction

- Players are really different from each other: heavier and harder to move, lighter and faster, more accurate, and so on.
- You have a bigger squad, and find new players in a pool.
- You buy, sell and develop players, so it feels like managing a team.
- Each player starts with potential, and gets closer to it by playing.
- Open: a separate management mode, or part of the career mode.

#### Proposed traits

Each one gives something and takes something away, so there is no best player, only the right one for the job.

| Type      | Good at                                     | Price to pay                                      |
| --------- | ------------------------------------------- | ------------------------------------------------- |
| Rock      | Heavy: hard to push away                    | A shorter maximum shot                            |
| Rocket    | Light and fast: crosses the pitch           | Easily pushed away, and hits the ball more softly |
| Sniper    | A longer aim line                           | Less power                                        |
| Banker    | Keeps its speed off the walls               | Hard to stop where you want                       |
| Anchor    | Stops quickly, right where you leave it     | Doesn't travel far                                |
| Cat       | Extra reach in its own goal area            | A short aim line                                  |
| Playmaker | A pass to a team-mate can earn another play | Less power                                        |

Weight already exists in the physics. Measured with the same head-on shot:

| Weight      | How far it's pushed | Speed it gives the ball |
| ----------- | ------------------- | ----------------------- |
| Light (0.7) | 24% further         | 15% slower              |
| Normal (1)  |                     |                         |
| Heavy (1.6) | 30% less            | 19% faster              |

So a heavy player also hits harder. Without a price, heavy would simply be better.

#### Proposed growth

- **Type** never changes: it's who the player is.
- **Level** grows by playing, as Aim, Power and Keeping do today.
- **Potential** is the ceiling, and it's hidden at first. Scouting or playing reveals it little by little.

#### Proposed market

- A squad of 6 to 8, with 4 on the pitch.
- Money comes from cup rounds, finals and selling players.
- A few players are on offer between cups, not a long list.
- Rival clubs buy and sell too, so a player you sold can come back to score against you.

#### To decide

- [ ] A separate mode, or part of the career?
- [ ] Do players get older and retire?
- [ ] Do opponents have types too?
- [ ] Which types make the first version?

#### To take care of

- Existing careers must keep working as they are.
- Saved goals are simulated again when replayed, so each one must remember the types of the players on the pitch.
- The opponent must understand types, or it will waste them.
- Every type needs to be simulated, to check that none wins too often.

### Territory

You score goals, but you also score for controlling zones of the pitch at the end of each turn. Positioning matters even
when the ball is nowhere near a goal.

### Puzzles

A fixed position, one goal to score in two shots, and maybe a condition such as "must go off the wall". A position takes
very little space, so puzzles could be shared as a short code or link. The game could even make them from real goals
you've scored.

### Golf

One player, one ball, and a course of strange pitches with bumpers and narrow gaps. Each hole has a par. It's the same
engine with a completely different feel.

### Weather and pitches

Ice with almost no friction, mud that stops everything, a sloping pitch, bumpers in the middle, goals that slide from
side to side. Together they could make a cup of chaos, with a different pitch every round.

## Parking

Ideas we might explore later.

### Simultaneous orders

Both sides plan their shots in secret, then everything goes at once. Players collide on the way and a clever pass gets
intercepted, so you're really playing against your opponent's mind. The same orders always give the same result, so it's
fair and can be replayed.

### Play a friend by link

A match is a list of shots, so a turn could be sent as a short link in a message. Your friend opens it, sees your move
exactly as it happened, plays theirs and sends a link back. It's like correspondence chess, with no server.
