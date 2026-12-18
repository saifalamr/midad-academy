import sharp from 'sharp';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const output = resolve('docs/product/phase9-batch-c-visuals');
await mkdir(output, { recursive: true });
const screens = [
  'p10-12-individual-live-game-student', 'p10-12b-individual-live-game-teacher',
  'p10-13-synchronized-group-game-teacher', 'p10-13b-synchronized-group-game-student',
  'p10-14-live-student-activity-monitoring',
];
const rows = [];
for (let index = 0; index < screens.length; index++) {
  const id = screens[index].split('-').slice(0, 2).join('-');
  for (const [width, height] of [[390, 844], [1024, 1024]]) {
    const reference = resolve(output, `${screens[index]}-${width}-reference.png`);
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
await writeFile(resolve(output, 'comparison.md'), `# Phase 9 Batch C visual captures\n\nLeft: original Stitch HTML. Right: implemented classroom with local controlled fixture data. Both captures use IBM Plex Sans Arabic and Material Symbols at the same viewport. Original HTML is unchanged.\n\n| Screen | Viewport | Raw RGB mean absolute difference |\n|---|---:|---:|\n${rows.join('\n')}\n\nReference participants, progress, answer counts and XP are illustrative. Implementation captures use a published local game and actual persisted attempts with one connected test student. No fictional scores or reward amounts were inserted to match the static samples. Raw image differences include these unavoidable content and media state differences; they are not a pixel-perfect claim.\n`);
