import { chromium } from '@playwright/test';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const out = resolve('docs/product/phase9-batch-a-visuals');
await mkdir(out, { recursive: true });
const input = '/tmp/phase9-tailwind-input.css';
const cssFile = '/tmp/phase9-reference.css';
await writeFile(input, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(resolve('node_modules/.bin/tailwindcss'), ['-c','apps/web/tailwind.config.ts','-i',input,'-o',cssFile,'--content','design/stitch/screens/classroom/p10-0*.html'], { stdio: 'inherit' });
const tailwind = await readFile(cssFile, 'utf8');
const font = async path => (await readFile(resolve(path))).toString('base64');
const localFonts = `@font-face{font-family:'IBM Plex Sans Arabic';src:url(data:font/woff2;base64,${await font('node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2')}) format('woff2');font-weight:400} @font-face{font-family:'IBM Plex Sans Arabic';src:url(data:font/woff2;base64,${await font('node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2')}) format('woff2');font-weight:500 700} @font-face{font-family:'Material Symbols Outlined';src:url(data:font/ttf;base64,${await font('apps/web/public/fonts/material-symbols-outlined.ttf')}) format('truetype')} .material-symbols-outlined{font-family:'Material Symbols Outlined';font-feature-settings:'liga'}`;
const browser = await chromium.launch({ headless: true, executablePath: await chromiumPath(), args: ['--no-sandbox', '--disable-setuid-sandbox'] });
for (const name of ['p10-01-pre-class-device-check','p10-02-student-waiting-room','p10-03-teacher-live-classroom','p10-04-student-live-classroom','p10-05-group-classroom-layout','p10-06-individual-classroom-layout']) {
  for (const [width,height] of [[390,844],[1024,1024],[1440,900],[844,390]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.route('https://cdn.tailwindcss.com/**', route => route.abort());
    await page.route('https://fonts.googleapis.com/**', route => route.abort());
    await page.goto(`file://${resolve(`design/stitch/screens/classroom/${name}.html`)}`, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: `${tailwind}\n${localFonts}` });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}/${name}-${width}-reference.png`, fullPage: true });
    await page.close();
  }
}
await browser.close();
