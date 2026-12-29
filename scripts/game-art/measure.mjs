/* eslint-env browser */
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const dir = resolve(process.argv[2]);
assert(!dir.startsWith(resolve('../..') + '/'));
process.chdir(dir);
const m = JSON.parse(fs.readFileSync('runtime/manifest.json'));

let source = {},
  bench = {};
for (let a of m.assets.filter(
  (a) =>
    a.crop &&
    ['coast', 'garden', 'girl', 'places', 'travel', 'interface', 'guide', 'objects'].includes(
      a.source
    )
)) {
  source[a.file] = await sharp('masters/' + a.source + '.png')
    .extract(a.crop)
    .png()
    .toBuffer();
}
let b = await chromium.launch({ executablePath: '/usr/bin/chromium' });
for (let mode of ['png', 'webp']) {
  bench[mode] = [];
  for (let i = 0; i < 3; i++) {
    let p = await b.newPage();
    await p.route('**/*', (r) => {
      const name = r.request().url().split('/').pop();
      if (name === 'index.html') return r.fulfill({ path: 'index.html', contentType: 'text/html' });
      if (!m.assets.some((a) => a.file === name)) return r.abort();
      if (source[name] && mode === 'png')
        return r.fulfill({ body: source[name], contentType: 'image/png' });
      return r.fulfill({ path: 'runtime/' + name, contentType: 'image/webp' });
    });
    await p.goto('http://127.0.0.1/index.html');
    bench[mode].push(
      await p.evaluate(async () => {
        const ready = async (t) => {
          let a = [...document.images];
          await Promise.all(a.map((x) => x.decode()));
          let urls = new Set(a.map((x) => x.src));
          return {
            ms: performance.now() - t,
            bytes: [...urls].reduce(
              (n, x) => n + performance.getEntriesByName(x)[0].encodedBodySize,
              0
            ),
            rgba: [...urls].reduce((n, x) => {
              let el = a.find((y) => y.src === x);
              return n + el.naturalWidth * el.naturalHeight * 4;
            }, 0),
          };
        };
        const map = await ready(0),
          s = document.querySelector('select'),
          t = performance.now();
        s.value = '8';
        s.dispatchEvent(new Event('change'));
        return { map, maze: await ready(t) };
      })
    );
    await p.close();
  }
}
fs.writeFileSync('cost.json', JSON.stringify(bench, null, 2));
console.log(JSON.stringify(bench));
await b.close();
