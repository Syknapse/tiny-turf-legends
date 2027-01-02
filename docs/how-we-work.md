# How we work on this game

How changes are made, tested and released. The code itself is described in [CLAUDE.md](../CLAUDE.md), and the reasons
behind the rules and numbers in [decisions.md](decisions.md).

## Who does what

- **Syk** decides what the game should be, plays it on a phone, and sends lists of changes.
- **Claude** makes the technical decisions, builds everything on the list, checks it and releases it, without asking
  about details that have a sensible default.
- When Syk asks to talk something through, or for a low-down first, answer with the options and a recommendation, and
  change nothing until Syk says so.
- Say first if one item makes the game much more complicated than it's worth.

## A change, from start to finish

1. **Read the code it touches,** and [decisions.md](decisions.md) if it changes a rule or a number.
2. **Measure before choosing a number.** Points, targets, difficulty and physics are decided with simulations.
3. **Build it,** in the style of the code around it.
4. **Add tests** for new rules, and for any bug that got through.
5. **Look at it.** Take screenshots at phone size and open them. Tests don't notice ugly or cramped.
6. **Check that nothing else moved** with the comparison tool.
7. **Release** and check the live site.
8. **Report** in plain language: what changed, what to look for when playing, and what wasn't tested.

## Tools

| Command                  | What it answers                                 | Time        |
| ------------------------ | ----------------------------------------------- | ----------- |
| `npm test`               | Does everything still work, old saves included? | 1 min       |
| `npm run simulate`       | What happens over hundreds of matches?          | 1 min       |
| `npm run compare`        | Did anything change that shouldn't have?        | 1 min       |
| `npm run screenshots`    | What does it look like?                         | 10 s        |
| `npm run release -- 5.3` | Is it ready to publish?                         | 1 min       |
| `npm run live`           | Did the live site get every file?               | up to 3 min |

Each file in `tools/` explains its options at the top.

### Simulating

Two computer teams play each other without a screen, using the game's own physics, scoring and opponent.

```sh
npm run simulate -- --plays 3 --target 10              # how does this set-up play?
npm run simulate -- --skill 0.9 --rival-skill 0.5      # how much does a stronger team win?
```

**Trying a smarter opponent:** copy `src/ai.js` to `src/ai-new.js`, change the copy, and let them play each other.
Delete the copy before releasing, or it ends up in the game.

```sh
npm run simulate -- --plays 2 --rival src/ai-new.js
```

**Trying a rule or a bonus:** run it, change the code, run it again, and compare.

Reading the results:

- **Look at the "give or take" number.** With 400 matches it's about 5 points, so 53% against 47% means nothing.
  Halving it takes four times as many matches: use `--seconds 200`.
- **Ask whether a bonus rewards skill or luck.** If it often happens when nobody is trying, it should pay little.
- **Ask whether a trick is worth trying.** A team that goes for tricks should do at least as well as one that only takes
  the likeliest goal.
- **Computer players aren't people.** They can't show what is fun or what a person will exploit. Say so in the report,
  and ask Syk to try it.

### Comparing

`npm run compare` plays the same careers in the last commit and in the working copy, with the same random numbers, clock
and taps. Every screen, drawing step and saved byte should match.

- Use it for any change that should be invisible, and to show that work on skill mode leaves classic careers alone.
- When a difference is intended, switch that one thing off for a moment and check that the rest is identical.
- `npm run compare -- <commit>` compares with an older version.

### Setting up a situation

The browser console and the tests can reach into the game through `window.FC`:

```js
FC.auto = true;
FC.speed = 20; // plays by itself, fast
Object.assign(FC.M.w.b[8], { x: 170, y: 80 }); // moves the ball (players are 0-3 ours, 4-7 theirs)
FC.fire(3, 0, -700); // our fourth player shoots straight up
```

`tests/browser/helpers.js` has ready-made steps for founding a club, playing a match and scoring a goal.

## Saves

People's careers matter more than any feature. Before changing what is saved:

1. Make a real save with the version being replaced, and add it to `tests/fixtures/`. The upgrade tests then open it.
2. Bump `VERSION` and extend `migrate()` in `src/store.js`.
3. Where possible, work new statistics out from the matches already saved, so that they also cover the past.

Backups are for the player to keep. They never go into this repository.

## Releasing

There is no pull request: `main` is the live site.

1. `npm run release -- 5.3`, after the last change.
2. Only if it says "Ready to publish": commit and push to `main`.
3. `npm run live`.

Changes to `docs/`, `tools/` or `tests/` alone don't need a new version: phones only download the game itself.

**What can't be tested here:** a real phone. Vibration, sound, how a shot feels and how fast it runs need Syk to try
them. Always say so when a change touches them.

## Mistakes worth remembering

| What happened                                                                                               | What we do now                                                                   |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 4.5 opened to a blank screen for existing careers, because code ran before something further down was ready | Modules without circular imports; upgrade tests with real saves; a rescue screen |
| Short simulations gave contradictory answers                                                                | Check the "give or take" number before believing a result                        |
| The Slant formation allowed a goal straight from kick-off                                                   | Tests try kick-off shots in every formation                                      |
| Test scripts were lost with the session that made them                                                      | Anything useful twice goes into `tools/` or `tests/`                             |
