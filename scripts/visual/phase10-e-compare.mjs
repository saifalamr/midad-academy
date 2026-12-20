import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = resolve('docs/product/phase10-batch-e-visuals');
await mkdir(out, { recursive: true });
await writeFile(
  '/tmp/phase10-e-input.css',
  '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n'
);
execFileSync(resolve('node_modules/.bin/tailwindcss'), [
  '-c',
  'apps/web/tailwind.config.ts',
  '-i',
  '/tmp/phase10-e-input.css',
  '-o',
  '/tmp/phase10-e-reference.css',
  '--content',
  'design/stitch/screens/admin/p11-*.html',
]);
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const screens = [
  ['27', 'service-requests', 'requests'],
  ['28', 'communication-center', 'communication'],
  ['29', 'notification-mgmt', 'notifications'],
  ['30', 'reports-analytics', 'reports'],
  ['31', 'audit-logs', 'audit'],
  ['32', 'academy-settings', 'academy-settings'],
];
const data = {
  requests: [
    {
      id: 'r1',
      kind: 'MAKEUP',
      reason: 'طلب تعويض حصة',
      status: 'OPEN',
      version: 1,
      createdAt: '2026-11-30T18:00:00Z',
      student: { user: { name: 'ريان السبيعي' }, parent: { user: { name: 'خالد السبيعي' } } },
      course: { title: 'التأسيس الصوتي' },
    },
  ],
  support: [],
  messages: [
    {
      id: 'm1',
      body: 'استفسار حول الواجب',
      parent: { user: { name: 'خالد السبيعي' } },
      teacher: { user: { name: 'أ. نورة' } },
      createdAt: '2026-11-30T18:00:00Z',
    },
  ],
  announcements: [
    {
      id: 'a1',
      title: 'تحديث مواعيد إجازة منتصف الفصل',
      body: 'إعلان',
      status: 'PUBLISHED',
      recipientCount: 1,
      createdAt: '2026-11-30T18:00:00Z',
    },
  ],
  templates: [
    {
      id: 't1',
      key: 'LESSON_REMINDER',
      title: 'تذكير الحصة المباشرة',
      body: 'موعد الحصة',
      channel: 'IN_APP',
      active: true,
    },
  ],
  policy: { content: 'تلتزم الأكاديمية بحماية خصوصية الأطفال.', published: true, version: 1 },
  settings: {
    id: 'academy',
    nameArabic: 'أكاديمية مداد لتعليم العربية',
    timeZone: 'Asia/Riyadh',
    defaultLanguage: 'ar',
    version: 1,
  },
  auditRows: [
    {
      id: 'au1',
      action: 'COURSE_APPROVED',
      targetId: 'c1',
      actor: { name: 'الإدارة' },
      createdAt: '2026-11-30T18:14:00Z',
    },
  ],
  metrics: {
    activeEnrollments: 1,
    completedSessions: 1,
    scheduledSessions: 1,
    completedLearningStates: 1,
    completedGameAttempts: 1,
    publishedProgressReports: 1,
  },
};
const results = [],
  errors = [];
for (const width of [390, 1024]) {
  const context = await browser.newContext({
    viewport: { width, height: 1024 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await context.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const value =
      path === '/api/auth/me'
        ? { id: 'admin1', name: 'أ. نورة', role: 'ADMIN' }
        : path === '/api/admin/batch-e/overview'
          ? data
          : null;
    return route.fulfill({
      status: value ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(value ? { data: value } : { error: 'unmocked' }),
    });
  });
  for (const [id, name, screen] of screens) {
    const ref = await context.newPage();
    await ref.goto(`file://${resolve(`design/stitch/screens/admin/p11-${id}-${name}.html`)}`);
    await ref.addStyleTag({ path: '/tmp/phase10-e-reference.css' });
    await ref.addStyleTag({
      content: `@font-face{font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}')} .material-symbols-outlined{font-family:'Material Symbols Outlined'!important;font-feature-settings:'liga';width:1em;display:inline-block;overflow:hidden;white-space:nowrap}`,
    });
    await ref.evaluate(() => document.fonts.ready);
    const rp = resolve(out, `p11-${id}-reference-${width}.png`);
    await ref.screenshot({ path: rp });
    const impl = await context.newPage();
    impl.on('pageerror', (e) => errors.push(`${id}/${width}: ${e.message}`));
    await impl.goto(`http://127.0.0.1:3006/admin?screen=${screen}`);
    await impl.locator('h1').waitFor();
    await impl.evaluate(() => document.fonts.ready);
    const ip = resolve(out, `p11-${id}-implementation-${width}.png`);
    await impl.screenshot({ path: ip });
    const box = (p) =>
      p.evaluate(() => ({
        headingY: Math.round(document.querySelector('h1')?.getBoundingClientRect().y || 0),
        mainWidth: Math.round(document.querySelector('main')?.getBoundingClientRect().width || 0),
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      }));
    const rb = await box(ref),
      ib = await box(impl);
    const a = await sharp(rp)
      .ensureAlpha()
      .extract({ left: 0, top: 0, width, height: 1024 })
      .raw()
      .toBuffer();
    const b = await sharp(ip)
      .ensureAlpha()
      .extract({ left: 0, top: 0, width, height: 1024 })
      .raw()
      .toBuffer();
    let total = 0;
    for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
    results.push({
      screen: `p11-${id}`,
      width,
      meanAbsoluteDifference: Number((total / a.length).toFixed(2)),
      reference: rb,
      implementation: ib,
    });
    await ref.close();
    await impl.close();
  }
  await context.close();
}
for (const width of [320, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await context.route('**/api/**', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) })
  );
  for (const [id, , screen] of screens) {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${id}/${width}: ${e.message}`));
    await page.goto(`http://127.0.0.1:3006/admin?screen=${screen}`);
    results.push({
      screen: `p11-${id}`,
      width,
      implementation: {
        overflow: await page.evaluate(() =>
          Math.max(0, document.documentElement.scrollWidth - innerWidth)
        ),
      },
    });
    await page.close();
  }
  await context.close();
}
await browser.close();
await writeFile(resolve(out, 'measurements.json'), JSON.stringify({ results, errors }, null, 2));
console.log(JSON.stringify({ results, errors }));
