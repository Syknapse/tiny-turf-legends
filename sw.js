// Offline copy of the game. The list below is written by `npm run release`: do not edit it by hand.
// A new version is downloaded as a complete set and only used once every file matches its fingerprint,
// so the phone never runs a mix of old and new files.
/* files:start */
const CACHE = 'ttl-c0e61808fa8b';
const FILES = {
  'index.html': 'f4a94fdb17011f6f',
  'styles.css': '2b0a7070e6477537',
  'manifest.webmanifest': '661a9108cb0672f9',
  'icon-192.png': 'c0c3bed1e7db3568',
  'icon-512.png': 'fb6b1f665055e314',
  'src/ai.js': '61f1d5b46a636aaa',
  'src/backup.js': '2ae941210ff3e9f9',
  'src/career.js': '8cdf846f7d29bc2f',
  'src/clubs.js': 'dbe674d5dd63d19e',
  'src/dev.js': 'dceab6f481bd2ddf',
  'src/main.js': 'a4786a17ac68608e',
  'src/match/camera.js': '2042cdc360cf237b',
  'src/match/defence.js': 'aa97baffde2ea18d',
  'src/match/draw.js': 'e987e80dab246854',
  'src/match/engine.js': 'e9d53380a80699e1',
  'src/match/input.js': '2d6bbe816f524133',
  'src/match/replay-data.js': '89ec2a0f77c673ab',
  'src/match/replay.js': 'd2dcfac44020d768',
  'src/match/start.js': 'c70754e956c10d3c',
  'src/match/state.js': 'f434a6ceffaedebe',
  'src/physics.js': 'e4b495d6ce3e8973',
  'src/release.js': '5e5b23bc61ba37ef',
  'src/rules.js': 'e54ebaaf9a87e683',
  'src/scoring.js': 'a35e76bcf54753bb',
  'src/settings.js': 'b3c7b7725908e93a',
  'src/skills.js': 'c29ac2ca3bc747e4',
  'src/sound.js': 'e74f07ccbfc22e98',
  'src/store.js': '74a9c6cc454369a7',
  'src/ui/core.js': '1bad35db76d07860',
  'src/ui/events.js': 'd4df45ef0751010e',
  'src/ui/home.js': 'b5b772929f1c2b8c',
  'src/ui/hub.js': '76f9f887e4a3ba11',
  'src/ui/parts.js': 'a3eff95c1de72e25',
  'src/ui/post.js': '658ec54b3d02ad1c',
  'src/ui/profiles.js': 'c1ff726a2b83000d',
  'src/ui/settings-screens.js': '5953f56abac145b2',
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
