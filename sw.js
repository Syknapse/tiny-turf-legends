// Offline copy of the game. The list below is written by `npm run release`: do not edit it by hand.
// A new version is downloaded as a complete set and only used once every file matches its fingerprint,
// so the phone never runs a mix of old and new files.
/* files:start */
const CACHE = 'ttl-176dccf4e169';
const FILES = {
  'index.html': 'f4a94fdb17011f6f',
  'styles.css': 'e171c8855eca7f37',
  'manifest.webmanifest': '661a9108cb0672f9',
  'icon-192.png': 'c0c3bed1e7db3568',
  'icon-512.png': 'fb6b1f665055e314',
  'src/ai.js': '6daf41733bf26ad7',
  'src/backup.js': '2ae941210ff3e9f9',
  'src/career.js': '8cdf846f7d29bc2f',
  'src/clubs.js': 'dbe674d5dd63d19e',
  'src/dev.js': 'dceab6f481bd2ddf',
  'src/main.js': '9f9529dedeef70eb',
  'src/match/camera.js': '2042cdc360cf237b',
  'src/match/defence.js': '09403e94cd1a121d',
  'src/match/draw.js': '2dd0c61bf0ac90b6',
  'src/match/engine.js': '726cc4b9bb4567dc',
  'src/match/input.js': '2d6bbe816f524133',
  'src/match/replay-data.js': '89ec2a0f77c673ab',
  'src/match/replay.js': 'ced6c4c529ed5ea8',
  'src/match/start.js': '106e66411485e59b',
  'src/match/state.js': 'f434a6ceffaedebe',
  'src/physics.js': '962c50877981e99d',
  'src/release.js': 'f7baa163f98e7d7a',
  'src/rules.js': '08aa4d7cea18e3c6',
  'src/scoring.js': '9e4de234906ef427',
  'src/settings.js': '140e784e3e5979ca',
  'src/skills.js': 'c29ac2ca3bc747e4',
  'src/sound.js': 'e74f07ccbfc22e98',
  'src/store.js': '74a9c6cc454369a7',
  'src/ui/core.js': '1bad35db76d07860',
  'src/ui/events.js': 'd4df45ef0751010e',
  'src/ui/home.js': '7fc0d4b42502c1ad',
  'src/ui/hub.js': '76f9f887e4a3ba11',
  'src/ui/parts.js': 'a3eff95c1de72e25',
  'src/ui/post.js': '658ec54b3d02ad1c',
  'src/ui/profiles.js': 'c1ff726a2b83000d',
  'src/ui/settings-screens.js': '960e10adffd0cb97',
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
