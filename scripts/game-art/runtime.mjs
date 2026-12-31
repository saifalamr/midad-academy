import fs from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const root = 'apps/web/public/game-art/v1/';
const read = (p) => JSON.parse(fs.readFileSync(p));
const [base, extra] = process.argv.slice(2);
const manifest = 'scripts/game-art/runtime.json';
const componentDir = 'apps/web/src/components/game-city/';
const clips = read(componentDir + 'motion.json');
let catalog;
if (base && extra) {
  const previous = read(base + '/runtime/manifest.json');
  const assets = [
    ...previous.assets.filter((a) =>
      /^(wardrobe-(teal|gold|compass)$|boy|girl|turn|guide|cue|coast|places|regions|end|garden-(closed|open|floor|exit|entry|wall|cross|corner|tee|block|pad)|travel-(barrier|road|start|finish|cart|breeze|chest|opened|journal|lens|badge)|objects-(key|book))/.test(
        a.id
      )
    ),
    ...read(extra + '/assets.json'),
  ];
  catalog = {
    sources: ['E7.4.2B Production/runtime/manifest.json', 'E7.4.2C ImageGen'],
    actions: ['boy', 'girl'].map((x) => read(extra + '/masters/' + x + '-actions.json')),
    steps: read(extra + '/masters/steps.json'),
    interface: read(extra + '/masters/interface.json'),
    sounds: previous.sounds,
    clips,
    masters: Object.fromEntries(
      ['steps', 'interface', 'boy-actions', 'girl-actions'].map((k) => [
        k,
        createHash('sha256')
          .update(fs.readFileSync(extra + '/masters/' + k + '.png'))
          .digest('hex'),
      ])
    ),
    assets,
  };
  for (const a of assets)
    fs.copyFileSync(
      (a.source.endsWith('-actions') || ['interface', 'steps'].includes(a.source) ? extra : base) +
        '/runtime/' +
        a.file,
      root + a.file
    );
  for (const a of assets.filter((a) => /^(regions-|places-|end-)/.test(a.id))) {
    const id = a.id + '-small',
      file = id + '.webp';
    const { data, info } = await sharp(root + a.file)
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer({ resolveWithObject: true });
    fs.writeFileSync(root + file, data);
    assets.push({
      ...a,
      id,
      file,
      width: info.width,
      height: info.height,
      bytes: data.length,
      source: a.id,
      sha256: createHash('sha256').update(data).digest('hex'),
    });
  }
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
  assert(!m.exif && !m.xmp);
  assert.deepEqual([m.format, m.width, m.height], ['webp', a.width, a.height]);
  if (/^(boy|girl|turn|guide|steps)/.test(a.id)) {
    assert(m.hasAlpha && m.width === 280 && m.height === 280);
    const alpha = await sharp(buf).extractChannel('alpha').raw().toBuffer();
    assert(alpha.includes(255));
    for (let i = 0; i < 280; i++) {
      assert(
        !alpha[i] && !alpha[279 * 280 + i] && !alpha[280 * i] && !alpha[280 * i + 279],
        a.id + ' edge'
      );
    }
    if (!a.id.startsWith('guide-'))
      assert(
        Math.abs(Math.floor(alpha.findLastIndex((v) => v > 128) / 280) - 265) < 6,
        a.id + ' baseline'
      );
  }
}
assert.deepEqual(catalog.clips, clips);
for (const [action, list] of Object.entries(clips))
  for (const pose of list.split(' '))
    for (const hero of ['boy', 'girl']) {
      const id = ['down', 'up'].includes(action)
        ? 'steps-' + hero + '-' + pose
        : pose.startsWith('guide-')
          ? pose
          : pose.startsWith('@')
            ? 'turn-' + hero + '-' + pose.slice(1)
            : hero + '-' + pose;
      assert(ids.has(id), 'missing frame ' + id);
    }
for (const file of fs.readdirSync(componentDir).filter((f) => /\.(tsx|css)$/.test(f))) {
  const source = fs.readFileSync(componentDir + file, 'utf8');
  for (const match of source.matchAll(/art\('([a-z0-9-]+)'\)|game-art\/v1\/([a-z0-9-]+)\.webp/g)) {
    const id = match[1] || match[2];
    assert(ids.has(id), file + ' ' + id);
  }
}
assert.equal(fs.readdirSync(root).length, ids.size);
console.log(
  ids.size,
  'verified',
  catalog.assets.reduce((s, a) => s + a.bytes, 0),
  'bytes'
);
