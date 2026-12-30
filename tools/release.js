// npm run release -- 4.7   sets the version the player sees, refreshes the file list in sw.js, then runs every check
// npm run release          the same, keeping the version
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));

export function swFileList() {
  const src = readdirSync(new URL('src/', root), { recursive: true })
    .map((f) => 'src/' + f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.js'));
  const files = ['index.html', 'styles.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...src.sort()];
  const sha = (data) => createHash('sha256').update(data).digest('hex');
  const hashes = files.map((f) => [f, sha(read(f)).slice(0, 16)]);
  return `/* files:start */
const CACHE = 'ttl-${sha(JSON.stringify(hashes)).slice(0, 12)}';
const FILES = {
${hashes.map(([f, h]) => `  '${f}': '${h}',`).join('\n')}
};
/* files:end */`;
}

export const swIsCurrent = () => read('sw.js').toString().includes(swFileList());

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  if (version) {
    if (!/^\d+(\.\d+)+$/.test(version)) throw new Error('Version should look like 4.7');
    const path = new URL('src/release.js', root);
    writeFileSync(path, readFileSync(path, 'utf8').replace(/RELEASE = '[^']*'/, `RELEASE = '${version}'`));
  }
  const sw = read('sw.js').toString();
  writeFileSync(new URL('sw.js', root), sw.replace(/\/\* files:start \*\/[\s\S]*\/\* files:end \*\//, swFileList()));
  console.log(readFileSync(new URL('src/release.js', root), 'utf8').match(/RELEASE = '([^']*)'/)[1], '- sw.js updated');
  if (!process.env.SKIP_CHECKS)
    for (const check of ['lint', 'test']) {
      const { status } = spawnSync('npm', ['run', check], { cwd: fileURLToPath(root), stdio: 'inherit' });
      if (status) {
        console.error(`\nNOT ready to publish: ${check} failed`);
        process.exit(1);
      }
    }
  console.log('\nReady to publish');
}
