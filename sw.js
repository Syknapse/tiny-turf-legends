// Offline copy of the game. The list below is written by `npm run release`: do not edit it by hand.
// A new version is downloaded as a complete set and only used once every file matches its fingerprint,
// so the phone never runs a mix of old and new files.
/* files:start */
const CACHE = 'ttl-72d58e352cde';
const FILES = {
  'index.html': 'f4a94fdb17011f6f',
  'styles.css': 'b42254ce909a5f0b',
  'manifest.webmanifest': '661a9108cb0672f9',
  'icon-192.png': 'c0c3bed1e7db3568',
  'icon-512.png': 'fb6b1f665055e314',
  'src/ai.js': '69716047d837c906',
  'src/backup.js': '2ae941210ff3e9f9',
  'src/career.js': 'ae4dde31b558becf',
  'src/clubs.js': 'dbe674d5dd63d19e',
  'src/dev.js': 'dceab6f481bd2ddf',
  'src/main.js': '01a852e432a4b8a6',
  'src/match/camera.js': '2042cdc360cf237b',
  'src/match/defence.js': 'aa97baffde2ea18d',
  'src/match/draw.js': '271cb73e81a5850c',
  'src/match/engine.js': 'fa5db75e427cba9f',
  'src/match/input.js': '2d6bbe816f524133',
  'src/match/replay-data.js': '89ec2a0f77c673ab',
  'src/match/replay.js': '7536c62024c61063',
  'src/match/start.js': 'cb805d5f933eb2d8',
  'src/match/state.js': 'f434a6ceffaedebe',
  'src/physics.js': 'd293e2effcdc27ca',
  'src/release.js': '103607fa1de6cb95',
  'src/rules.js': 'e54ebaaf9a87e683',
  'src/scoring.js': '8c4d0d0e5dd3bd61',
  'src/settings.js': '0a9f3d977752553a',
  'src/skill-stats.js': '44192569419f4d72',
  'src/skill-story.js': 'c6ae28359dc7aec5',
  'src/skills.js': 'c29ac2ca3bc747e4',
  'src/sound.js': 'e74f07ccbfc22e98',
  'src/store.js': '226782634114cc56',
  'src/ui/core.js': '1bad35db76d07860',
  'src/ui/events.js': '6b7611f4e20a5df3',
  'src/ui/home.js': 'd8c55d73a8287d9c',
  'src/ui/hub.js': '5e948393d8c61ab8',
  'src/ui/parts.js': '9d65b56f801b87a9',
  'src/ui/post.js': '76ea56c1d7fe1963',
  'src/ui/profiles.js': 'db93455791a665f6',
  'src/ui/settings-screens.js': '6f9dcca0a2f0ca90',
  'src/ui/skill-screens.js': '19f8de7ef4c4a36e',
  'src/updates.js': '77863fc45bcca3ce',
  'src/util.js': '11f007df1e29cd6c',
};
/* files:end */

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function download(cache, path, expected) {
  const res = await fetch(path, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  const hash = hex(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()));
  if (!hash.startsWith(expected)) throw new Error(`${path} is not the expected version`);
  await cache.put(path, res);
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(Object.entries(FILES).map(([path, hash]) => download(cache, path, hash)));
    })(),
  );
});

// updates.js says when it is a good moment to switch
self.addEventListener('message', (e) => {
  if (e.data === 'use-new-version') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // only our own old caches: other projects can live on the same address
      for (const name of await caches.keys()) if (name.startsWith('ttl-') && name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const wanted = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(wanted, { ignoreSearch: true }))
      .then((hit) => hit || fetch(e.request)),
  );
});
