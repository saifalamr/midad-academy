import sharp from 'sharp';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const output = resolve('docs/product/phase9-batch-a-visuals');
await mkdir(output, { recursive: true });
const screens = [
  'pre-class-device-check', 'student-waiting-room', 'teacher-live-classroom',
  'student-live-classroom', 'group-classroom-layout', 'individual-classroom-layout',
];
const rows = [];
for (let index = 0; index < screens.length; index++) {
  const id = `p10-0${index + 1}`;
  for (const [width, height] of [[390, 844], [1024, 1024]]) {
    const reference = resolve(output, `${id}-${screens[index]}-${width}-reference.png`);
    const implementation = resolve(`test-results/${id}-${width}-implementation.png`);
    const crop = async file => {
      const meta = await sharp(file).metadata();
      const top = await sharp(file).extract({ left: 0, top: 0, width, height: Math.min(height, meta.height) }).png().toBuffer();
      return sharp({ create: { width, height, channels: 4, background: '#fff' } })
        .composite([{ input: top, left: 0, top: 0 }]).png().toBuffer();
    };
    const left = await crop(reference);
    const right = await crop(implementation);
    const a = await sharp(left).raw().toBuffer();
    const b = await sharp(right).raw().toBuffer();
    let total = 0;
    for (let pixel = 0; pixel < a.length; pixel += 4) {
      total += Math.abs(a[pixel] - b[pixel]) + Math.abs(a[pixel + 1] - b[pixel + 1]) + Math.abs(a[pixel + 2] - b[pixel + 2]);
    }
    const mae = (total / (width * height * 3)).toFixed(2);
    await sharp({ create: { width: width * 2, height, channels: 4, background: '#fff' } })
      .composite([{ input: left, left: 0, top: 0 }, { input: right, left: width, top: 0 }])
      .png().toFile(resolve(output, `${id}-${width}-side-by-side.png`));
    await copyFile(implementation, resolve(output, `${id}-${width}-implementation.png`));
    rows.push(`| ${id} | ${width}×${height} | ${mae}/255 |`);
  }
}
await writeFile(resolve(output, 'comparison.md'), `# Phase 9 Batch A visual captures\n\nLeft: original Stitch HTML. Right: implemented classroom with real local fixture data. Both captures use the same IBM Plex Sans Arabic and Material Symbols fonts and the viewport shown. Original HTML is unchanged.\n\n| Screen | Viewport | Raw RGB mean absolute difference |\n|---|---:|---:|\n${rows.join('\n')}\n\nThe raw metric is **not a pixel-perfect fidelity score**: the static references contain fictional names, media, letter cards, and network values. Implementation captures use an authorized local lesson, actual participant count and media state, and a blank shared board until a teacher provides content. Device permissions and room state also differ. Compare the side-by-side images for layout differences; these data differences should not be corrected with fake records.\n`);
