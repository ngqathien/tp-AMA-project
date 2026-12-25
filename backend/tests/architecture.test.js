import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';

const SRC = join(import.meta.dirname, '../src');
const LAYERS = ['domain', 'application', 'adapters', 'infrastructure'];
const files = globSync('**/*.js', { cwd: SRC });
const layerOf = (file) => file.split('/')[0];

test('the source files are found', () => {
  assert.ok(files.length > 10);
});

for (const file of files) {
  test(`${file} imports only inward, and no packages in an inner layer`, () => {
    const layer = layerOf(file);
    const source = readFileSync(join(SRC, file), 'utf8');

    const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map(([, target]) => target);

    for (const target of imports) {
      if (target.startsWith('.')) {
        const targetLayer = layerOf(relative(SRC, join(SRC, dirname(file), target)));
        assert.ok(LAYERS.indexOf(targetLayer) <= LAYERS.indexOf(layer), `${file} imports outward: ${target}`);
      } else {
        assert.ok(!['domain', 'application'].includes(layer), `${file} imports a package: ${target}`);
      }
    }
  });
}
