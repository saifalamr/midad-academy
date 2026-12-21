import { chromium } from '@playwright/test';
import { chromiumPath } from '../chromium.mjs';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const browser = await chromium.launch({ headless: true, executablePath: process.env.PHASE11_CHROMIUM ?? await chromiumPath(), args: ['--no-sandbox','--disable-setuid-sandbox'] });
const base = process.env.PHASE11_WEB_URL ?? 'http://127.0.0.1:3016';
const rows=[];
for(const width of [320,390,768,1024,1440]) for(const language of ['ar','en']) for(const theme of ['light','dark']) {
  const context=await browser.newContext({viewport:{width,height:900}});
  await context.addInitScript(({language,theme})=>{localStorage.setItem('midad-auth-language',language);localStorage.setItem('midad-home-theme',theme);},{language,theme});
  for(const path of ['/forbidden','/a-page-that-does-not-exist','/access-expired','/locked','/maintenance']) {
    const page=await context.newPage(); await page.goto(`${base}${path}`);
    await page.locator('.shared-system-action').waitFor();
    rows.push(await page.evaluate(({path,width,language,theme})=>({path,width,language,theme,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),dir:document.documentElement.dir,actualTheme:document.documentElement.dataset.midadTheme,heading:document.querySelector('h1')?.textContent,buttonHeight:Math.round(document.querySelector('.shared-system-action')?.getBoundingClientRect().height||0)}),{path,width,language,theme}));
    await page.close();
  }
  await context.close();
}
await browser.close();
await writeFile(resolve('docs/product/phase11-visuals/responsive.json'),JSON.stringify(rows,null,2));
const failures=rows.filter(row=>row.overflow||row.dir!==(row.language==='en'?'ltr':'rtl')||row.actualTheme!==row.theme||row.buttonHeight<40);
console.log(JSON.stringify({checked:rows.length,failures}));
if (failures.length) process.exitCode = 1;
