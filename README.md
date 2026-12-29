# Tiny Turf Legends

A tabletop flick-football game (4 v 4) with a career mode: found a club, play knockout cups, and follow your players' stats and progress over the years.

Play: https://syknapse.github.io/tiny-turf-legends/

- Single self-contained `index.html`; no build step, no dependencies.
- Works offline once loaded (service worker in `sw.js`); add it to your phone's home screen from Chrome.
- Saves are kept in the browser's local storage on your device.

When releasing a new version, bump the cache name in `sw.js` (`ttl-vN`) and the version label in `index.html`.
