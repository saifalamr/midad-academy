import { chromium } from '@playwright/test';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const output = resolve('docs/product/phase11-visuals');
await mkdir(output, { recursive: true });
await writeFile('/tmp/phase11-input.css', '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(resolve('node_modules/.bin/tailwindcss'), ['-c','apps/web/tailwind.config.ts','-i','/tmp/phase11-input.css','-o','/tmp/phase11-reference.css','--content','design/stitch/screens/shared-states/p12-*.html']);
const browser = await chromium.launch({ headless: true, executablePath: process.env.PHASE11_CHROMIUM ?? await chromiumPath(), args: ['--no-sandbox','--disable-setuid-sandbox','--allow-file-access-from-files'] });
const names = ['shared-loading-feedback','shared-overlays-controls','shared-discovery-access','shared-system-pages','ltr-dark-reference'];
const routes = ['/admin','/maintenance','/forbidden','/a-missing-phase11-page','/forbidden'];
const webUrl = process.env.PHASE11_WEB_URL ?? 'http://127.0.0.1:3016';
const rows = [];
for (const width of [390, 1024]) {
  const context = await browser.newContext({ viewport: { width, height: 950 }, deviceScaleFactor: 1 });
  await context.addInitScript(() => { localStorage.setItem('midad-auth-language','ar'); localStorage.setItem('midad-home-theme','light'); });
  await context.route('**/api/auth/me', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"Unauthorized"}' }));
  await context.route('**/api/system/status', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{"maintenance":false}}' }));
  for (let i = 0; i < 5; i++) {
    const id = `p12-0${i+1}`;
    const ref = await context.newPage();
    await ref.goto(`file://${resolve(`design/stitch/screens/shared-states/${id}-${names[i]}.html`)}`);
    await ref.addStyleTag({ path: '/tmp/phase11-reference.css' });
    await ref.addStyleTag({ content: `@font-face{font-family:'IBM Plex Sans Arabic';src:url('file://${resolve('node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2')}')}@font-face{font-family:Outfit;src:url('file://${resolve('node_modules/@fontsource/outfit/files/outfit-latin-700-normal.woff2')}')}@font-face{font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}')} .material-symbols-outlined{font-family:'Material Symbols Outlined'!important;font-feature-settings:'liga'}` });
    await ref.evaluate(() => document.fonts.ready);
    await ref.screenshot({ path: `${output}/${id}-reference-${width}.png`, fullPage: true });
    const impl = await context.newPage();
    if (i === 0) await impl.route('**/api/auth/me', async route => { await new Promise(resolve => setTimeout(resolve, 5000)); await route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"Unauthorized"}' }); });
    if (i === 4) await impl.addInitScript(() => { localStorage.setItem('midad-auth-language','en'); localStorage.setItem('midad-home-theme','dark'); });
    await impl.goto(`${webUrl}${routes[i]}`, { waitUntil: 'domcontentloaded' });
    if (i === 1) await impl.evaluate(() => window.dispatchEvent(new CustomEvent('midad-notice',{ detail: 'راجع البيانات قبل المتابعة' })));
    await impl.waitForTimeout(350);
    await impl.evaluate(() => document.fonts.ready);
    await impl.screenshot({ path: `${output}/${id}-implementation-${width}.png`, fullPage: true });
    rows.push({ id, width, reference: await ref.evaluate(() => ({ overflow: Math.max(0, document.documentElement.scrollWidth-innerWidth), sectionWidth: Math.round(document.querySelector('section')?.getBoundingClientRect().width || 0) })), implementation: await impl.evaluate(() => ({ overflow: Math.max(0, document.documentElement.scrollWidth-innerWidth), cardWidth: Math.round(document.querySelector('.shared-system-card,.feedback-dialog,.shared-loading-card')?.getBoundingClientRect().width || 0), language: document.documentElement.lang, direction: document.documentElement.dir, theme: document.documentElement.dataset.midadTheme })) });
    await ref.close(); await impl.close();
  }
  await context.close();
}
await browser.close();
await writeFile(`${output}/measurements.json`, JSON.stringify(rows, null, 2));
console.log(JSON.stringify(rows));
