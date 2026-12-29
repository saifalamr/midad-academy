/* eslint-env es2021 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { once } from 'node:events';
const dir = resolve(process.argv[2]);
assert(!dir.startsWith(resolve('../..') + '/'));
process.chdir(dir);
const server = createServer((req, res) => {
  const path = req.url.slice(1);
  if (
    !/^(index\.html|runtime\/[a-z0-9-]+\.(webp|wav)|masters\/[a-z]+\.png)$/.test(path) ||
    !fs.existsSync(path)
  ) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    'Content-Type',
    path.endsWith('.html')
      ? 'text/html'
      : path.endsWith('.wav')
        ? 'audio/wav'
        : 'image/' + path.split('.').pop()
  );
  res.end(fs.readFileSync(path));
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
});
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 850 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  page.on('response', (r) => {
    if (!r.ok()) errors.push(r.url());
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const decoded = () =>
    page.evaluate(async () => {
      await Promise.all([...globalThis.document.images].map((x) => x.decode()));
      return performance.now();
    });
  const cmd = (k) =>
    page
      .locator('[data-cmd="' + k + '"]')
      .first()
      .click({ timeout: 3000 });
  const go = async (i) => {
    await page.selectOption('select', String(i));
    await decoded();
  };
  let data = {};
  for (const mode of ['png', 'webp']) {
    const samples = [];
    for (let i = 0; i < 3; i++) {
      const p = await browser.newPage();
      if (mode === 'png')
        await p.route('**/runtime/coast-world.webp', (r) =>
          r.continue({ url: url.replace('index.html', 'masters/coast.png') })
        );
      await p.goto(url);
      samples.push(
        await p.evaluate(async () => {
          const el = globalThis.document.querySelector('.scene img');

          await el.decode();
          return {
            ready: performance.now(),
            bytes: performance.getEntriesByName(el.src).at(-1)?.encodedBodySize,
          };
        }, mode)
      );
      await p.close();
    }
    data[mode] = samples;
  }
  await page.goto(url);
  data.initial = await decoded();
  data.coldMaze = await page.evaluate(async () => {
    const s = globalThis.document.querySelector('#menu'),
      t = performance.now();
    s.value = '8';
    s.dispatchEvent(new Event('change'));
    await Promise.all([...globalThis.document.images].map((x) => x.decode()));
    return performance.now() - t;
  });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 920 });
    for (const lang of ['ar', 'en']) {
      if ((await page.getAttribute('html', 'lang')) !== lang) await page.click('#lang');
      for (let i = 0; i < 15; i++) {
        await go(i);
        assert(
          await page.evaluate(
            () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth
          ),
          lang + width + ' page ' + i
        );
        if ([0, 1, 8, 9, 10, 11, 14].includes(i) || width === 390 || width === 1440) {
          await page.waitForTimeout(345);
          await page.screenshot({
            path: 'review/' + lang + width + '-' + i + '.png',
            fullPage: true,
          });
        }
      }
    }
  }
  await go(0);
  await cmd('z1');
  await decoded();
  await go(1);
  await cmd('boy');
  await cmd('badge');
  await cmd('badge');
  await page.screenshot({ path: 'review/boy.png' });
  for (let k of ['walk', 'fly', 'girl', 'walk', 'blink', 'turn', 'land', 'celebrate']) {
    await cmd(k);
    if (k === 'girl') continue;
    const frames = await page.evaluate(async () => {
      let s = new Set(),
        d = [],
        t = performance.now(),
        l = t;
      while (performance.now() - t < 1250) {
        await new Promise(globalThis.requestAnimationFrame);
        const n = performance.now();
        d.push(n - l);
        l = n;
        s.add([...globalThis.document.querySelectorAll('.actors img')].map((i) => i.src).join(','));
      }
      return [s.size, d.length, d.sort((a, b) => a - b)[Math.floor(d.length * 0.95)]];
    });
    console.log(k, frames);
    assert(frames[0] >= 2);
    data[k === 'walk' && !data.boyWalk ? 'boyWalk' : k] = frames;
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cmd('walk');
  await decoded();
  assert.match(await page.getAttribute('.actor', 'src'), /stride4/);
  await page.locator('#mute').tap();
  await page.waitForTimeout(350);
  assert(!(await page.locator('#note').evaluate((e) => e.textContent.includes('unavailable'))));
  await page.locator('#volume').press('ArrowRight');
  for (let game of [8, 9]) {
    await go(game);
    for (let j = 0; j < 2; j++) {
      await page.locator('[data-cmd=left]').focus();
      await page.keyboard.press('ArrowLeft');
      assert.match(await page.textContent('output'), /blocked/);
      await cmd('right');
      await cmd('right');
      await cmd('check');
      for (let k of game === 8 ? (j ? 'rdrrdrd' : 'ddrruurr') : j ? 'rrrru' : 'rrr')
        await cmd({ r: 'right', u: 'up', d: 'down' }[k]);
      assert.match(await page.textContent('output'), /complete/);
      await cmd('layout');
    }
  }
  await go(11);
  await cmd('key');
  await cmd('harbor');
  await cmd('chest');
  await cmd('p12');
  assert.deepEqual(errors, []);
  fs.writeFileSync('measurements.json', JSON.stringify(data, null, 2));
  console.log(data);
} finally {
  await browser.close();
  server.close();
}
