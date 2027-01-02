# Tiny Turf Legends

Offline phone game (4 v 4 tabletop football with a career mode). Plain HTML, CSS and JavaScript modules: no framework,
no build step, no runtime dependencies. GitHub Pages serves the root of `main`, so **a push to `main` is a release**.

## Rules that protect players

- Never rename the `flickcup_*` storage keys (`src/store.js`). People's careers live under them.
- Saves from every older version must keep opening. When the save format changes, bump `VERSION`, extend `migrate()`,
  and add a save made by the version being replaced to `tests/fixtures/`. Never edit existing fixtures.
- Never change the meaning of existing saved values. Saved goals are re-simulated, so changing `step()` in
  `src/physics.js` breaks them, unless old goals keep the old behaviour.
- Career rules are locked when a club is founded; comfort settings can change at any time.
- Everything stays on the device. No analytics, accounts or network calls.

## Structure

`index.html` holds the page and the rescue screen (a plain script, so it works even when the modules do not).
`src/main.js` starts everything and runs the frame loop. Each file says at the top what it is for.

| Where                                | What                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `physics.js`, `ai.js`                | Simulation and opponent; no screen, no saved data                                                 |
| `rules.js`, `settings.js`            | Every setting is described once in `rules.js`; screens and resets follow                          |
| `store.js`, `backup.js`              | Saved data                                                                                        |
| `career.js`, `clubs.js`, `skills.js` | Cups, results, records, awards, nemesis                                                           |
| `ui/`                                | Menu screens: functions returning HTML; `data-a` buttons handled in `events.js`                   |
| `match/`                             | The match: `engine.js` flow, `defence.js` stats, `replay*.js`, `camera.js`, `input.js`, `draw.js` |
| `updates.js`, `sw.js`                | Offline copy and updates                                                                          |

- Skill matches: `scoring.js` holds the points, `SKILL_RULES` in `rules.js` the target and plays per turn. A goal is
  rated from the contact log that `physics.js` keeps (`startLog`), which only watches and must never change the movement.
- A skill career has `S.skill` (target and plays, fixed at founding). Its scores are points, and so are its awards,
  records and stories; only Aim still grows with goals. Classic goals have no `pts`.
- Skill statistics are worked out from `S.matches` in `skill-stats.js` and never stored, so new ones also cover old
  matches. `skill-story.js` writes the headlines and story entries, `ui/skill-screens.js` draws the screens. Classic
  careers keep their own screens in `ui/hub.js` and `ui/profiles.js`.
- No circular imports. They caused a blank screen at startup once.
- A module's exported variables can only be replaced by that module, so others call a function (`setM`, `useCareer`...).
- `updates.js` must not import anything from the game: it is what replaces a version that fails to start.
- `window.FC` (`src/dev.js`) is for tests and the console: `FC.auto = true; FC.speed = 20` plays by itself.

## Working on it

    npm install && npm start      # http://localhost:8000 (modules do not load from file://)
    npm test                      # everything, about 40 s; npm run test:unit for the quick ones
    npm run format

The browser tests need Playwright with Chromium. Claude Code cloud sessions have it; elsewhere:
`npm install --no-save playwright && npx playwright install chromium`.

## Releasing

1. `npm run release -- 4.7` sets the version players see, refreshes the file list in `sw.js`, and runs lint and tests.
   Run it after the last change: phones refuse a version whose files do not match that list.
2. Only if it ends with "Ready to publish": commit and push to `main`.
