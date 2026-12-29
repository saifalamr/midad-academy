import sharp from 'sharp';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const dest = resolve(process.argv[2]);
assert(!dest.startsWith(resolve('../..') + '/'), 'Use an external directory');
process.chdir(dest);
const assets = [],
  names = new Set();
const kids =
  'front back right angle stride1 stride2 stride3 stride4 run jump wave think find read win sit';
const actions = process.argv.includes('--actions');
const sequence =
  'idle blink breathe hello run1 run2 run3 run4 reach1 reach2 reach3 reach4 read1 read2 read3 read4';
const sheets = actions
  ? {
      'boy-actions': sequence,
      'girl-actions': sequence,
      steps:
        'boy-down1 boy-down2 boy-down3 boy-down4 boy-up1 boy-up2 boy-up3 boy-up4 girl-down1 girl-down2 girl-down3 girl-down4 girl-up1 girl-up2 girl-up3 girl-up4',
      interface:
        'pin lock done flag listen playing replay mute front back tile arch star branch path cloud',
    }
  : {
      fixture: 'sun',
      girl: kids,
      boy: kids,
      guide:
        'front left right angle idle blink step walk up glide down land point think cheer rest',
      turn: 'girl-left girl-angle girl-correct girl-retry boy-left boy-angle boy-correct boy-retry',
      wardrobe:
        'puff curls sunhat tie shirt vest jacket tunic green blue boots shoes gold teal bag compass',
      interface:
        'pin locked done flag speaker playing replay mute face back tile portrait spark fork rope cloud',
      garden:
        'floor block wall corner tee cross closed open pad exit entry flowers palm bridge tree rocks',
      travel:
        'road lane start finish cart breeze barrier pots chest opened journal lens cap badge scarf pack',
      objects: 'apple book key jug boat shell',
      more: 'orange carrot rabbit sparrow pencil leaf boot arch lamp',
      landmarks: 'forest city oasis mountain harbor house',
      regions: 'forest desert harbor mountain',
      places: 'court library garden arena',
      coast: 'world',
      end: 'finish',
    };
const clips = {
  walk: [120, 'stride1 stride2 stride3 stride4'],
  turn: [240, 'front angle right back'],
  fly: [140, 'up glide down glide'],
  blink: [165, 'idle blink idle'],
  look: [310, 'left front right'],
  step: [200, 'step walk'],
  land: [180, 'up glide down land idle'],
  celebrate: [300, 'front wave win'],
  gate: [250, 'closed open'],
  collect: [260, 'chest opened'],
  drive: [210, 'cart breeze'],
};
function record(id, src, usage, details) {
  assert(!names.has(id));
  names.add(id);
  let file = id + (src === 'effects' ? '.wav' : '.webp'),
    data = fs.readFileSync('runtime/' + file);
  assets.push({
    id,
    file,
    version: 1,
    source: src,
    usage,
    bytes: data.length,
    sha256: createHash('sha256').update(data).digest('hex'),
    description: id.replaceAll('-', ' '),
    review: 'draft',
    rights: 'pending',
    academic: 'unreviewed',
    ...details,
  });
}
for (let [src, list] of Object.entries(sheets)) {
  const path = 'masters/' + src + '.png',
    {
      data,
      info: { width: w, height: h },
    } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const items = list.split(' '),
    cols = items.length === 1 ? 1 : items.length === 4 ? 2 : [6, 9].includes(items.length) ? 3 : 4,
    rows = items.length / cols;
  const photo = ['fixture', 'regions', 'places', 'end', 'coast'].includes(src),
    actor =
      src === 'steps' || src.endsWith('-actions') || ['girl', 'boy', 'guide', 'turn'].includes(src);
  const cuts = (size, count, axis) =>
    Array.from({ length: count + 1 }, (_, i) => {
      let mid = Math.round((size * i) / count);
      if (!i || i === count || photo) return mid;
      let best = Infinity,
        cut = mid;
      for (let j = mid - 42; j <= mid + 42; j++) {
        let cost = Math.abs(mid - j);
        for (let k = 0; k < (axis ? h : w); k++)
          if (data[(axis ? k * w + j : j * w + k) * 4 + 3] > 90) cost += 100;
        if (cost < best) {
          cut = j;
          best = cost;
        }
      }
      return cut;
    });
  let X = cuts(w, cols, 1),
    Y = cuts(h, rows, 0);
  for (let [i, name] of items.entries()) {
    const id = src + '-' + name,
      x = i % cols,
      y = Math.floor(i / cols);
    let l = X[x],
      r = X[x + 1],
      t = Y[y],
      b = Y[y + 1];
    if (photo && cols > 1) {
      l += 3;
      t += 3;
      r -= 3;
      b -= 3;
    }
    if (!photo) {
      let L = r,
        R = l,
        T = b,
        B = t;
      for (let j = t; j < b; j++)
        for (let k = l; k < r; k++) {
          let a = (j * w + k) * 4 + 3;
          if (data[a] < 35) data[a] = 0;
          if (data[a] > 138) {
            L = Math.min(L, k);
            R = Math.max(R, k);
            T = Math.min(T, j);
            B = Math.max(B, j);
          }
        }
      if (L === l || R === r - 1 || T === t || B === b - 1) console.log('inspect', id);
      l = Math.max(l, L - 2);
      r = Math.min(r, R + 3);
      t = Math.max(t, T - 2);
      b = Math.min(b, B + 3);
    }
    let crop = { left: l, top: t, width: r - l, height: b - t };
    let im = sharp(data, { raw: { width: w, height: h, channels: 4 } }).extract(crop);
    let max =
      src === 'fixture' ? 256 : photo ? 1500 : actor ? 256 : src === 'landmarks' ? 384 : 256;
    if (photo) im = im.removeAlpha();
    let tile = await im
      .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer({ resolveWithObject: true });
    let left = 0,
      top = 0;
    if (!photo) {
      let side = actor ? 280 : Math.max(tile.info.width, tile.info.height) + 10;
      left = Math.floor((side - tile.info.width) / 2);
      top =
        src === 'guide' && i >= 8 && i < 12
          ? Math.round((280 - tile.info.height) / 2)
          : actor
            ? 267 - tile.info.height
            : Math.floor((side - tile.info.height) / 2);
      im = sharp(tile.data).extend({
        left,
        top,
        right: side - left - tile.info.width,
        bottom: side - top - tile.info.height,
        background: '#00000000',
      });
    } else im = sharp(tile.data);
    let file = 'runtime/' + id + '.webp';
    await im.webp({ quality: photo ? 86 : 91, alphaQuality: 100 }).toFile(file);
    const md = await sharp(file).metadata();
    assert(!md.exif && !md.xmp && md.format === 'webp' && md.hasAlpha === !photo);
    if (!photo) {
      const a = await sharp(file).extractChannel('alpha').raw().toBuffer();
      assert(a.includes(0) && a.includes(255) && a[0] === 0);
    }
    record(
      id,
      src,
      {
        steps: 'Vertical movement',
        girl: 'adventurer',
        boy: 'adventurer',
        guide: 'guide only',
        travel: 'race/hunt/equipment',
        garden: 'maze/environments',
        objects: 'classic/hunt',
        more: 'classic/hunt',
        places: 'story/hunt/race',
        regions: 'map/story',
        landmarks: 'map',
        coast: 'navigation',
        end: 'completion',
        interface: 'shared',
        turn: 'feedback',
        wardrobe: 'attachment',
      }[src],
      {
        crop,
        width: md.width,
        height: md.height,
        alpha: md.hasAlpha,
        format: md.format,
        anchor:
          src === 'guide' && i >= 8 && i < 12 ? [0.5, 0.5] : actor ? [0.5, 267 / 280] : [0.5, 0.5],
      }
    );
  }
}
if (actions) {
  fs.writeFileSync('assets.json', JSON.stringify(assets));
  process.exit(0);
}
for (let i = 0; i < 6; i++)
  record('cue' + i, 'effects', 'optional UI', { format: 'PCM16', rate: 24000 });
const small = await sharp('masters/coast.png')
  .resize(740)
  .webp({ quality: 83 })
  .toFile('runtime/coast-mobile.webp');
record('coast-mobile', 'coast', 'navigation small', {
  width: small.width,
  height: small.height,
  alpha: false,
  format: 'webp',
  anchor: [0.5, 0.5],
});
for (const [id, group] of Object.entries(clips)) {
  const sources = ['walk', 'turn', 'celebrate'].includes(id)
    ? ['girl', 'boy']
    : [id === 'gate' ? 'garden' : ['collect', 'drive'].includes(id) ? 'travel' : 'guide'];
  for (const prefix of sources)
    for (const state of group[1].split(' ')) assert(names.has(prefix + '-' + state));
}
const attachments = {
  front: { badge: [0.58, 0.43], head: [0.5, 0.11], neck: [0.5, 0.36], feet: [0.5, 267 / 280] },
};
const sounds = {
  navigation: 0,
  collect: 2,
  correct: 3,
  retry: 1,
  gate: 3,
  checkpoint: 3,
  discovery: 4,
  completion: 5,
  celebration: 5,
};
fs.writeFileSync(
  'runtime/manifest.json',
  JSON.stringify({ clips, attachments, sounds, assets }, null, 2)
);
console.log(
  assets.length,
  'assets',
  assets.reduce((n, a) => n + a.bytes, 0),
  'bytes'
);
