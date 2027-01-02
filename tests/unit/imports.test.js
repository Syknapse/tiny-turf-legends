// Modules must not import each other in a circle: it once left the game on a blank screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('no circular imports', () => {
  const src = fileURLToPath(new URL('../../src/', import.meta.url));
  const files = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js'));
  const imports = new Map(
    files.map((f) => {
      const found = readFileSync(join(src, f), 'utf8').matchAll(/(?:from|import) '(\.[^']+)'/g);
      return [f, [...found].map((m) => join(f, '..', m[1]))];
    }),
  );
  const safe = new Set();
  const visit = (file, path) => {
    assert.ok(!path.includes(file), `circle: ${[...path, file].join(' > ')}`);
    if (safe.has(file)) return;
    assert.ok(imports.has(file), `${path.at(-1)} imports ${file}, which does not exist`);
    for (const next of imports.get(file)) visit(next, [...path, file]);
    safe.add(file);
  };
  for (const file of files) visit(file, []);
});
