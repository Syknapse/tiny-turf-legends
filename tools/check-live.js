// npm run live    after a release: is every file on the live site the one in this copy of the game?
// Pages takes a minute or two to publish, so this waits for the new version to appear.
import { createHash } from 'node:crypto';
import { swFileList } from './release.js';

const SITE = 'https://syknapse.github.io/tiny-turf-legends/';
const WAIT = 180;
const get = async (path) => {
  const res = await fetch(`${SITE}${path}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};

const list = swFileList();
const end = Date.now() + WAIT * 1000;
while (!(await get('sw.js')).toString().includes(list)) {
  if (Date.now() > end) {
    console.error(`The live site still has another version after ${WAIT} s. Was everything pushed?`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 5000));
}
const files = [...list.matchAll(/'([^']+)': '([0-9a-f]{16})'/g)];
const wrong = (
  await Promise.all(
    files.map(async ([, path, hash]) =>
      createHash('sha256')
        .update(await get(path))
        .digest('hex')
        .startsWith(hash)
        ? null
        : path,
    ),
  )
).filter(Boolean);
console.log(`${files.length - wrong.length} of ${files.length} live files match`);
if (wrong.length) {
  console.error('Different:', wrong.join(', '));
  process.exit(1);
}
