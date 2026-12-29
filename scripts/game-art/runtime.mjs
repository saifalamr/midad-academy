import fs from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const root = 'apps/web/public/game-art/v1/';
const read = (p) => JSON.parse(fs.readFileSync(p));
const [base, extra] = process.argv.slice(2);
const manifest = 'scripts/game-art/runtime.json';
let catalog;
if (base && extra) {
  const previous = read(base + '/runtime/manifest.json');
  const assets = [
    ...previous.assets.filter((a) =>
      /^(boy|girl|turn|guide|cue|coast|places|regions|end|garden-(closed|open|floor|exit|entry|wall|cross|corner|tee|block|pad)|travel-(barrier|road|start|finish|cart|breeze|chest|opened|journal|lens|badge)|objects-(key|book))/.test(
        a.id
      )
    ),
    ...read(extra + '/assets.json'),
  ];
  catalog = {
    sources: ['E7.4.2B Production/runtime/manifest.json', 'E7.4.2C ImageGen'],
    actions: ['boy', 'girl'].map((x) => read(extra + '/masters/' + x + '-actions.json')),
    sounds: previous.sounds,
    assets,
  };
  for (const a of assets)
    fs.copyFileSync(
      (a.source.endsWith('-actions') ? extra : base) + '/runtime/' + a.file,
      root + a.file
    );
  fs.writeFileSync(manifest, JSON.stringify(catalog, null, 2) + '\n');
} else catalog = read(manifest);
const ids = new Set();
for (const a of catalog.assets) {
  assert(!ids.has(a.id));
  ids.add(a.id);
  const buf = fs.readFileSync(root + a.file);
  assert.equal(createHash('sha256').update(buf).digest('hex'), a.sha256);
  assert.equal(buf.length, a.bytes);
  if (a.file.endsWith('.wav')) {
    assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
    continue;
  }
  const m = await sharp(buf).metadata();
  assert.deepEqual([m.format, m.width, m.height], ['webp', a.width, a.height]);
  if (/^(boy|girl|turn|guide)/.test(a.id))
    assert(m.hasAlpha && m.width === 280 && m.height === 280);
}
assert.equal(fs.readdirSync(root).length, ids.size);
console.log(
  ids.size,
  'verified',
  catalog.assets.reduce((s, a) => s + a.bytes, 0),
  'bytes'
);
