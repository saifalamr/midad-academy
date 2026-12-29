import fs from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
const dir = resolve(process.argv[2]);
assert(!dir.startsWith(resolve('../..') + '/'));
// Import the real board and scene rules without their database or server dependencies.
const error = fs
  .readFileSync('../../apps/api/src/lib/access.ts', 'utf8')
  .match(/export function httpError\([^]*?\n}/)[0];
const { outputFiles } = await build({
  entryPoints: ['preview.js'],
  bundle: true,
  minify: true,
  write: false,
  plugins: [
    {
      name: 'error-only',
      setup(b) {
        b.onResolve({ filter: /^\.\/access$/ }, () => ({ path: 'error', namespace: 'local' }));
        b.onLoad({ filter: /.*/, namespace: 'local' }, () => ({ loader: 'ts', contents: error }));
      },
    },
  ],
});
const manifest = JSON.parse(fs.readFileSync(dir + '/runtime/manifest.json'));
fs.writeFileSync(
  dir + '/index.html',
  fs
    .readFileSync('preview.html', 'utf8')
    .replace(
      '/*DATA*/',
      () => 'globalThis.catalog=' + JSON.stringify(manifest) + ';' + outputFiles[0].text
    )
);
