import type { Page } from '@playwright/test';
import { appendFileSync } from 'node:fs';
export async function measureArt(page: Page, engine: string, world: string, game: string) {
  const dir = process.env.MIDAD_ART_METRICS;
  if (!dir) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Network.enable');
  const mobile = engine === 'LANGUAGE_MAZE';
  await page.setViewportSize({ width: mobile ? 390 : 1440, height: 900 });
  if (mobile) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 3 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 70,
      downloadThroughput: 625000,
      uploadThroughput: 250000,
    });
  }
  const measure = async (label: string) => {
    console.log('Readiness sample', engine, label);
    const stats = await page.evaluate(async () => {
      const visible = [...document.images].filter(
        (i) =>
          !i.closest('details:not([open])') &&
          (i.loading !== 'lazy' ||
            (i.checkVisibility() && i.getBoundingClientRect().top < innerHeight))
      );
      await Promise.all(
        visible.map((i) =>
          Promise.race([
            i.decode().catch(() => {}),
            new Promise<void>((_, reject) =>
              setTimeout(
                () =>
                  reject(new Error('Visible image decode deadline: ' + new URL(i.src).pathname)),
                8000
              )
            ),
          ])
        )
      );
      const ready = performance.now(),
        frames: number[] = [];
      let prev = ready;
      while (performance.now() - ready < 500) {
        await new Promise(requestAnimationFrame);
        frames.push(performance.now() - prev);
        prev = performance.now();
      }
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      return {
        ready,
        bytes: resources.reduce((n, r) => n + r.transferSize, 0),
        art: resources
          .filter((r) => r.name.includes('/game-art/'))
          .reduce((n, r) => n + r.transferSize, 0),
        frames: frames.length,
        p95: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
      };
    });
    const metrics = (await cdp.send('Performance.getMetrics')).metrics.filter((x) =>
      ['TaskDuration', 'JSHeapUsedSize'].includes(x.name)
    );
    appendFileSync(
      dir + '/run.jsonl',
      JSON.stringify({ engine, label, mobile, ...stats, metrics }) + '\n'
    );
    await page.screenshot({ path: dir + '/' + engine + '-' + label + '.png', fullPage: true });
  };
  if (mobile || engine === 'LETTER_RECOGNITION') {
    await page.goto('/student/games');
    await page.locator('main h1').first().waitFor();
    await measure('entrance');
    await page.goto('/student/games/worlds?path=' + world);
    await page.getByTestId('map-' + world).waitFor();
    await measure('world');
  }
  console.log('Measure introduction', engine);
  await page.goto(game);
  await page.locator('a[href*="/play"]').first().waitFor({ timeout: 15000 });
  await measure('intro-load');
  return async () => {
    await measure('game');
    await cdp.detach();
  };
}
export async function captureJourney(page: Page, engine: string) {
  const root = process.env.MIDAD_FRAMES;
  if (!root) return;
  const session = await page.context().newCDPSession(page);
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const dir = root + '/' + engine;
  mkdirSync(dir, { recursive: true });
  let i = 0;
  session.on('Page.screencastFrame', ({ sessionId, data, metadata }) => {
    void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const file = String(i++).padStart(5, '0') + '.jpg';
    writeFileSync(dir + '/' + file, Buffer.from(data, 'base64'));
    appendFileSync(dir + '/times', file + ' ' + metadata.timestamp + '\n');
  });
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 89, maxHeight: 980 });
  return async () => {
    await session.send('Page.stopScreencast');
    await session.detach();
  };
}
