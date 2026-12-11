import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const output = resolve('docs/product/phase7-batch-a-visuals');
await mkdir(output, { recursive: true });
const referenceCss = '/tmp/phase7-reference.css';
const tailwindInput = '/tmp/phase7-tailwind-input.css';
await writeFile(tailwindInput, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(resolve('node_modules/.bin/tailwindcss'), ['-c', 'apps/web/tailwind.config.ts', '-i', tailwindInput, '-o', referenceCss, '--content', 'design/stitch/screens/parent/p8-0[1-4]*.html'], { stdio: 'inherit' });
const browser = await chromium.launch({ headless: true, executablePath: await chromiumPath(), args: ['--no-sandbox', '--disable-setuid-sandbox'] });
const child = (id, name, avatarUrl, age, pct, teacherName) => ({
  id, name, avatarUrl, age, level: id === 'zaid' ? 'مستكشف الحروف' : 'براعم الحروف', totalPoints: id === 'zaid' ? 1240 : 480, coins: id === 'zaid' ? 340 : 20, coursePoints: 0,
  lessonsCompleted: id === 'zaid' ? 14 : 7, totalLessons: id === 'zaid' ? 18 : 10,
  materialProgress: [{ courseId: `course-${id}`, total: 100, completed: pct }],
  recentSessions: [],
  courses: [{ id: `course-${id}`, title: id === 'zaid' ? 'أساسيات القراءة والنطق' : 'مغامرة الحروف للمبتدئين', teacherName, teacherAvatarUrl: id === 'zaid' ? '/stitch/teacher_sara_avatar.png' : '/stitch/teacher_omar_avatar.png', upcomingSessions: [{ id: `session-${id}`, title: id === 'zaid' ? 'الحروف بالحركات الثلاث' : 'التعرف على حرف الباء والتاء', scheduledAt: id === 'zaid' ? '2026-11-27T13:30:00Z' : '2026-11-28T14:00:00Z', status: 'SCHEDULED' }] }],
  reports: id === 'zaid' ? [{ id: 'report-zaid', sessionTitle: 'تقرير القراءة الأسبوعي', publishedAt: '2026-11-25T13:00:00Z', teacherName, note: 'تطور ملحوظ في نطق حروف المد الثلاثة، ننصح بقراءة قصة قصيرة في عطلة نهاية الأسبوع.' }] : [],
  homework: id === 'zaid' ? [{ sessionId: 'hw-zaid', title: 'تدريب كتابة حرف الجيم والحاء', dueAt: '2026-11-29T16:00:00Z', submittedAt: null, gradedAt: null, feedback: null }, { sessionId: 'hw-graded', title: 'قراءة كلمات المد', dueAt: null, submittedAt: '2026-11-24T12:00:00Z', gradedAt: '2026-11-25T12:00:00Z', feedback: 'نطق واضح وممتاز' }] : [],
  pet: id === 'zaid' ? { name: 'نور', stage: 2, definition: { imageUrl: '/stitch/pet_fox_companion.png' } } : null,
  achievements: id === 'zaid' ? [{ id: 'badge-1', earnedAt: '2026-11-23T12:00:00Z', badge: { name: 'نجم القراءة الأسبوعي', iconUrl: '/stitch/badge_trophy_gold.png' } }] : [],
});
const children = [child('zaid','زيد بن طارق','/stitch/student_avatar_zaid.png',8,78,'أ. سارة المنصور'), child('layla','ليلى بنت طارق','/stitch/avatar_scientist_3d.png',6,64,'أ. عمر الحربي')];
const dashboardChildren = children.map((item) => ({ ...item, level: item.id === 'zaid' ? 'المستوى 3' : 'المستوى 1', lessonsCompleted: item.id === 'zaid' ? 19 : 10, totalLessons: item.id === 'zaid' ? 20 : 10 }));
const profile = { id: 'zaid', age: 8, dateOfBirth: '2018-04-12T00:00:00.000Z', homeLanguage: 'ar', learningPreferences: ['individual'], level: 'مستكشف الحروف', user: { name: 'زيد بن طارق', username: 'zaid', avatarUrl: '/stitch/student_avatar_zaid.png' }, availableAvatars: [] };
const screens = [
  ['p8-01-parent-dashboard','/parent','p8-01-parent-dashboard.html'],
  ['p8-02-my-children','/parent/children','p8-02-my-children.html'],
  ['p8-03-add-edit-child','/parent/children/zaid/edit','p8-03-add-edit-child.html'],
  ['p8-04-child-overview','/parent/children/zaid','p8-04-child-overview.html'],
];
const rows = [];
for (const [id, route, file] of screens) for (const width of [390, 1024]) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, locale: 'ar', timezoneId: 'Asia/Riyadh' });
  const ref = await context.newPage();
  await ref.route('https://cdn.tailwindcss.com/**', route => route.abort());
  await ref.route('https://fonts.googleapis.com/**', route => route.abort());
  await ref.goto(`file://${resolve('design/stitch/screens/parent',file)}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await ref.addStyleTag({ path: referenceCss });
  await ref.addStyleTag({ content: [400,500,600,700].map(weight => `@font-face { font-family: 'IBM Plex Sans Arabic'; font-style: normal; font-weight: ${weight}; src: url('file://${resolve('node_modules/@fontsource/ibm-plex-sans-arabic/files',`ibm-plex-sans-arabic-arabic-${weight}-normal.woff2`)}') format('woff2'); }`).join('') + `@font-face { font-family: 'Material Symbols Outlined'; src: url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}') format('truetype'); } .material-symbols-outlined {font-family:'Material Symbols Outlined'; font-weight:normal; font-style:normal; letter-spacing:normal; text-transform:none;}` });
  await ref.evaluate(async () => { await document.fonts.ready; });
  const refPath = `${output}/${id}-${width}-reference.png`; await ref.screenshot({ path: refPath, fullPage: true });
  const page = await context.newPage();
  await page.addInitScript(() => { localStorage.setItem('token','cookie'); localStorage.setItem('midad-auth-language','ar'); const NativeDate = Date; const fixed = new NativeDate('2026-11-27T12:00:00Z'); globalThis.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [fixed.getTime()])); } static now() { return fixed.getTime(); } }; });
  await page.route('**/api/auth/me', route => route.fulfill({ json: { data: { id:'parent', name:'طارق العتيبي', role:'PARENT' } } }));
  await page.route('**/api/parent/overview', route => route.fulfill({ json: { data: { children: id === 'p8-01-parent-dashboard' ? dashboardChildren : children } } }));
  await page.route('**/api/parent/subscriptions', route => route.fulfill({ json: { data: [
    { id: 'sub-zaid', childName: 'زيد بن طارق', title: 'باقة زيد الفردية', status: 'ACTIVE', expiresAt: '2026-12-15T00:00:00Z' },
    { id: 'sub-layla', childName: 'ليلى بنت طارق', title: 'باقة ليلى الجماعية', status: 'ACTIVE', expiresAt: '2026-12-05T00:00:00Z' },
  ] } }));
  await page.route('**/api/parent/notifications', route => route.fulfill({ json: { data: [
    { id: 'notice-1', title: 'صدر التقرير الأسبوعي لزيد', createdAt: '2026-11-27T10:00:00Z', href: '/parent/reports' },
    { id: 'notice-2', title: 'تذكير بتجديد اشتراك ليلى', createdAt: '2026-11-26T10:00:00Z', href: '/parent/subscriptions' },
  ] } }));
  await page.route('**/api/academy/children/zaid', route => route.fulfill({ json: { data: profile } }));
  await page.goto(`http://localhost:3000${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.locator('.parent-stitch').waitFor({ timeout: 15000 });
  if (id === 'p8-03-add-edit-child') await page.getByRole('textbox', { name: 'اسم الطفل الكامل' }).waitFor({ timeout: 15000 });
  else await page.getByRole('heading', { name: 'زيد بن طارق', exact: true }).first().waitFor({ timeout: 15000 });
  await page.waitForFunction(() => [...document.querySelectorAll('.parent-stitch img')].every(img => img.complete));
  await page.waitForTimeout(300);
  await page.evaluate(async () => { await document.fonts.ready; });
  const appPath = `${output}/${id}-${width}-implementation.png`; await page.screenshot({ path: appPath, fullPage: true });
  const left = sharp(await readFile(refPath)); const right = sharp(await readFile(appPath));
  const a = await left.metadata(); const b = await right.metadata(); const h = Math.min(a.height,b.height);
  const ar = await left.extract({left:0,top:0,width,height:h}).removeAlpha().raw().toBuffer();
  const br = await right.extract({left:0,top:0,width,height:h}).removeAlpha().raw().toBuffer();
  let sum=0; for(let i=0;i<ar.length;i++) sum+=Math.abs(ar[i]-br[i]); const mae=(sum/ar.length).toFixed(2);
  const comparison = `${output}/${id}-${width}-comparison.webp`;
  await sharp({ create:{ width: width*2, height:h, channels:3, background:'#fff' } }).composite([{input:await left.extract({left:0,top:0,width,height:h}).png().toBuffer(),left:0,top:0},{input:await right.extract({left:0,top:0,width,height:h}).png().toBuffer(),left:width,top:0}]).webp({quality:80}).toFile(comparison);
  rows.push({id,width,mae,referenceHeight:a.height,implementationHeight:b.height});
  console.log(`${id} ${width} MAE ${mae} height ${a.height}/${b.height}`);
  await context.close();
}
await browser.close();
await writeFile(`${output}/metrics.json`,JSON.stringify(rows,null,2));
