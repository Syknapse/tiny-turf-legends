/* Offline copy and updates. sw.js serves the game from the phone and downloads new versions as a complete set.
   When a set is ready we switch to it on the home screen, never in the middle of something.
   Loaded on its own and imports nothing from the game, so a version that fails to start can still be replaced. */
const sw = navigator.serviceWorker;

function goodMoment() {
  const app = document.getElementById('app');
  const screen = app.dataset.screen; // not set if the game failed to start
  return (!screen || screen === 'home') && app.style.display !== 'none' && !document.querySelector('.modal');
}

async function start() {
  const hadWorker = !!sw.controller;
  sw.addEventListener('controllerchange', () => hadWorker && location.reload(), { once: true });
  const reg = await sw.register('sw.js');
  if (!reg) return; // browsers that block service workers
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) reg.update().catch(() => {});
  });
  setInterval(() => {
    if (reg.waiting && goodMoment()) reg.waiting.postMessage('use-new-version');
  }, 500);
}

if (sw && /^https?:/.test(location.protocol)) start().catch(() => {});
