import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const load = (name) => JSON.parse(readFileSync(new URL(name + '.json', import.meta.url), 'utf8'));
const root = new URL('../../apps/web/public/game-art/', import.meta.url);
let total = 0,
  bytes = 0;
for (const [folder, items] of Object.entries({
  v1: load('runtime').assets,
  pets: load('pets').frames,
  room: load('room').runtime,
})) {
  const dir = new URL(folder + '/', root);
  const names = items.map((item) => item.file ?? item.name ?? item.id + '.webp');
  assert.deepEqual(readdirSync(dir).sort(), [...names].sort(), folder);
  for (const [index, file] of names.entries()) {
    const item = items[index];
    const data = readFileSync(new URL(file, dir));
    assert.equal(data.length, item.bytes, file);
    assert.equal(createHash('sha256').update(data).digest('hex'), item.sha256, file);
    if (file.endsWith('.webp')) {
      const image = sharp(data, { failOn: 'warning' });
      const meta = await image.metadata();
      assert.deepEqual(
        [meta.format, meta.width, meta.height],
        ['webp', item.width, item.height],
        file
      );
      if (folder === 'pets' || item.alpha || file.startsWith('wardrobe-'))
        assert(meta.hasAlpha, file);
      await image.raw().toBuffer();
    }
    total++;
    bytes += data.length;
  }
  console.log(folder, items.length);
}
console.log({ total, bytes });
