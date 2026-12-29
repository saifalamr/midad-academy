import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
process.chdir(resolve(process.argv[2], 'runtime'));
const { assets } = JSON.parse(readFileSync('manifest.json'));
const ids = new Set();
assert.equal(assets.length, readdirSync('.').length - 1);
for (const asset of assets) {
  const { id, file, bytes, sha256, format, alpha, width, height, anchor } = asset;
  assert(!ids.has(id) && /^[a-z0-9-]+$/.test(id));
  ids.add(id);
  assert.equal(file, id + (format === 'PCM16' ? '.wav' : '.webp'));
  const b = readFileSync(file);
  assert.equal(b.length, bytes);
  assert.equal(createHash('sha256').update(b).digest('hex'), sha256);
  if (format === 'PCM16') {
    assert.equal(b.toString('ascii', 0, 4), 'RIFF');
    assert.equal(b.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(b.readUInt32LE(4), bytes - 8);
    assert.equal(b.readUInt32LE(40), bytes - 44);
    assert.deepEqual(
      [20, 22, 34].map((i) => b.readUInt16LE(i)),
      [1, 1, 16]
    );
    assert.equal(b.readUInt32LE(24), 24000);
    continue;
  }
  const im = sharp(b),
    m = await im.metadata();
  assert.deepEqual([m.format, m.hasAlpha, m.width, m.height], ['webp', alpha, width, height]);
  assert(
    !m.exif && !m.xmp && !m.iptc && m.width <= 1500 && m.height <= 1500 && m.pages === undefined
  );
  assert(anchor.every((x) => x >= 0 && x <= 1));
  if (!alpha) {
    await im.raw().toBuffer();
    continue;
  }
  let a = await im.extractChannel('alpha').raw().toBuffer(),
    l = width,
    r = 0,
    t = height,
    d = 0;
  for (let i = 0; i < a.length; i++)
    if (a[i] > 128) {
      let x = i % width,
        y = Math.floor(i / width);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      d = Math.max(d, y);
    }
  assert(
    l > 0 &&
      r < width - 1 &&
      t > 0 &&
      d < height - 1 &&
      Math.max((r - l) / width, (d - t) / height) > 0.67,
    id
  );
  if (/^(boy|girl)-stride/.test(id))
    assert(width === 280 && height === 280 && Math.abs(d - 266) <= 4, id);
}
console.log(ids.size, 'verified');
