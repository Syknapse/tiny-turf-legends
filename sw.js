// Offline copy of the game. The list below is written by `npm run release`: do not edit it by hand.
// A new version is downloaded as a complete set and only used once every file matches its fingerprint,
// so the phone never runs a mix of old and new files.
/* files:start */
const CACHE = 'ttl-1a193d29d38f';
const FILES = {
  'index.html': 'f4a94fdb17011f6f',
  'styles.css': '82703e148fb8c91e',
  'manifest.webmanifest': '661a9108cb0672f9',
  'icon-192.png': 'c0c3bed1e7db3568',
  'icon-512.png': 'fb6b1f665055e314',
  'src/ai.js': '61f1d5b46a636aaa',
  'src/backup.js': '2ae941210ff3e9f9',
  'src/career.js': 'cdddaafb6ff2fbb9',
  'src/clubs.js': 'dbe674d5dd63d19e',
  'src/dev.js': 'dceab6f481bd2ddf',
  'src/main.js': 'a4786a17ac68608e',
  'src/match/camera.js': '2042cdc360cf237b',
  'src/match/defence.js': 'aa97baffde2ea18d',
  'src/match/draw.js': 'e987e80dab246854',
  'src/match/engine.js': '00a23246f58e42cb',
  'src/match/input.js': '2d6bbe816f524133',
  'src/match/replay-data.js': '89ec2a0f77c673ab',
  'src/match/replay.js': '40c7075d0294f964',
  'src/match/start.js': 'a6045c4107a8a503',
  'src/match/state.js': 'f434a6ceffaedebe',
  'src/physics.js': 'e4b495d6ce3e8973',
  'src/release.js': '50205f1c50babffa',
  'src/rules.js': 'e54ebaaf9a87e683',
  'src/scoring.js': 'fb1e4de066f941f8',
  'src/settings.js': '0a9f3d977752553a',
  'src/skills.js': 'c29ac2ca3bc747e4',
  'src/sound.js': 'e74f07ccbfc22e98',
  'src/store.js': '74a9c6cc454369a7',
  'src/ui/core.js': '1bad35db76d07860',
  'src/ui/events.js': '6b7611f4e20a5df3',
  'src/ui/home.js': 'f1bab4370bc8e4cc',
  'src/ui/hub.js': '674caf4c5abec001',
  'src/ui/parts.js': 'd0a124c82fce51de',
  'src/ui/post.js': 'fd96a6833ae1e73f',
  'src/ui/profiles.js': '3727bd2cfc3ca76c',
  'src/ui/settings-screens.js': 'f34513f21884317f',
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
