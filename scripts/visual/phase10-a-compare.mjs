import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = resolve('docs/product/phase10-batch-a-visuals');
await mkdir(out, { recursive: true });
const input = '/tmp/phase10-tailwind-input.css',
  css = '/tmp/phase10-reference.css';
await writeFile(input, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(resolve('node_modules/.bin/tailwindcss'), [
  '-c',
  'apps/web/tailwind.config.ts',
  '-i',
  input,
  '-o',
  css,
  '--content',
  'design/stitch/screens/admin/p11-*.html',
]);
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const pages = [
  ['01', 'admin-dashboard', ''],
  ['02', 'user-management', 'people'],
  ['03', 'student-management', 'students'],
  ['04', 'student-admin-profile', 'student-profile&id=st1'],
  ['05', 'parent-management', 'parents'],
  ['06', 'teacher-management', 'teachers'],
  ['07', 'teacher-assignment', 'teacher-assignment&id=tp1'],
  ['33', 'admin-security', 'security'],
];
const user = { id: 'admin1', name: 'أ. نورة العلي', role: 'ADMIN' };
const people = {
  users: [
    {
      id: 'u1',
      name: 'زيد بن طارق السالم',
      email: 'zaid@example.test',
      role: 'STUDENT',
      studentProfile: {
        id: 'st1',
        age: 8,
        level: 'المستوى 2',
        parent: { id: 'pp1', user: { name: 'طارق السالم' } },
      },
    },
    {
      id: 'u2',
      name: 'أ. سارة المنصور',
      email: 'sara@example.test',
      role: 'TEACHER',
      teacherProfile: { id: 'tp1', _count: { courses: 1 } },
    },
    {
      id: 'u3',
      name: 'طارق السالم',
      email: 'tareq@example.test',
      role: 'PARENT',
      parentProfile: {
        id: 'pp1',
        _count: { children: 2 },
        children: [
          { enrollments: [{ id: 'e1' }], serviceRequests: [{ id: 'r1' }] },
          { enrollments: [{ id: 'e2' }], serviceRequests: [] },
        ],
      },
      payments: [{ amount: 4800, currency: 'SAR' }],
    },
  ],
  total: 3,
  page: 1,
};
const overview = {
  teachers: [{ id: 'tp1', user: people.users[1] }],
  parents: [{ id: 'pp1', user: people.users[2] }],
  students: [
    { id: 'st1', age: 8, user: people.users[0], parent: { id: 'pp1', user: people.users[2] } },
  ],
  courses: [
    {
      id: 'c1',
      title: 'دورة التأسيس الصوتي',
      teacher: { id: 'tp1', user: people.users[1] },
      enrollments: [{ status: 'ACTIVE' }],
    },
  ],
};
const dashboard = {
  students: 1240,
  parents: 890,
  teachers: 48,
  courses: 18,
  activeEnrollments: 1200,
  todayLessons: 32,
  liveRooms: 3,
  monthlyCompletedPayments: [],
  applications: 12,
  placements: 4,
  requests: 2,
  activity: [],
};
const student = {
  id: 'st1',
  age: 8,
  level: 'المستوى 2',
  user: people.users[0],
  parent: { user: { name: 'طارق السالم' } },
  attendance: 24,
  homework: 3,
  games: 18,
  rewards: { xp: 1450, coins: 320 },
  enrollments: [{ id: 'e1', status: 'ACTIVE', course: { title: 'دورة التأسيس الصوتي' } }],
};
const errors = [];
const metrics = [];
for (const width of [320, 390, 1024, 1440]) {
  const context = await browser.newContext({
    viewport: { width, height: 1024 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => {
    localStorage.setItem('token', 'cookie');
  });
  await context.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    let data = null;
    if (url.pathname === '/api/auth/me') data = user;
    else if (url.pathname.endsWith('/batch-a/dashboard')) data = dashboard;
    else if (url.pathname.endsWith('/batch-a/people')) {
      const role = url.searchParams.get('role');
      data = {
        ...people,
        users: role === 'ALL' ? people.users : people.users.filter((p) => p.role === role),
      };
    } else if (url.pathname.endsWith('/overview')) data = overview;
    else if (url.pathname.endsWith('/admin/special')) data = [];
    else if (url.pathname.endsWith('/batch-a/students/st1/notes')) data = [];
    else if (url.pathname.includes('/batch-a/students/')) data = student;
    else if (url.pathname.includes('/batch-a/teachers/'))
      data = {
        id: 'tp1',
        bio: '',
        qualifications: [],
        user: people.users[1],
        courses: [
          {
            id: 'c1',
            title: 'دورة التأسيس الصوتي',
            format: 'INDIVIDUAL',
            _count: { enrollments: 1 },
          },
        ],
        lessonSlots: [],
        _count: { classSessions: 0 },
      };
    else if (url.pathname.endsWith('/batch-a/security'))
      data = {
        name: user.name,
        email: 'admin@example.test',
        mfaEnabledAt: new Date().toISOString(),
        remainingRecoveryCodes: 10,
        sessions: [{ id: 'current', userAgent: 'Chrome — Riyadh', createdAt: '2026-11-30T18:14:00Z', expiresAt: '2026-12-07T18:14:00Z', current: true }],
      };
    await route.fulfill({
      status: data ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(data ? { data } : { error: 'unmocked' }),
    });
  });
  for (const [number, name, screen] of pages) {
    const reference = await context.newPage();
    await reference.goto(
      `file://${resolve(`design/stitch/screens/admin/p11-${number}-${name}.html`)}`
    );
    await reference.addStyleTag({ path: css });
    await reference.addStyleTag({
      content: `@font-face {font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}') format('truetype')} .material-symbols-outlined{font-family:'Material Symbols Outlined'!important;font-feature-settings:'liga';width:1em;display:inline-block;overflow:hidden;white-space:nowrap}`,
    });
    await reference.waitForTimeout(250);
    await reference.screenshot({
      path: resolve(out, `p11-${number}-reference-${width}.png`),
      fullPage: true,
    });
    const implementation = await context.newPage();
    implementation.on('pageerror', (e) => errors.push(`${name} ${width}: ${e.message}`));
    await implementation.goto(`http://127.0.0.1:3006/admin${screen ? '?screen=' + screen : ''}`);
    await implementation.waitForFunction(
      () => document.querySelector('nav[aria-label="تنقل الجوال للإدارة"]') !== null,
      { timeout: 20000 }
    );
    await implementation.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    await implementation.screenshot({
      path: resolve(out, `p11-${number}-implementation-${width}.png`),
      fullPage: true,
    });
    const measure = () => ({
      title: document.querySelector('h1')?.textContent,
      mainWidth: Math.round(document.querySelector('main')?.getBoundingClientRect().width || 0),
      headingY: Math.round(document.querySelector('h1')?.getBoundingClientRect().y || 0),
      overflow: document.documentElement.scrollWidth - innerWidth,
      nav: !!document.querySelector('nav[aria-label="تنقل الجوال للإدارة"]'),
    });
    const [referenceMeasure, implementationMeasure] = await Promise.all([
      reference.evaluate(measure),
      implementation.evaluate(measure),
    ]);
    const referencePixels = await sharp(resolve(out, `p11-${number}-reference-${width}.png`)).ensureAlpha().extract({ left: 0, top: 0, width, height: 1024 }).raw().toBuffer();
    const implementationPixels = await sharp(resolve(out, `p11-${number}-implementation-${width}.png`)).ensureAlpha().extract({ left: 0, top: 0, width, height: 1024 }).raw().toBuffer();
    let difference = 0;
    for (let pixel = 0; pixel < referencePixels.length; pixel++) difference += Math.abs(referencePixels[pixel] - implementationPixels[pixel]);
    metrics.push({
      meanAbsoluteDifference: Number((difference / referencePixels.length).toFixed(2)),
      screen: `p11-${number}`,
      width,
      reference: referenceMeasure,
      implementation: implementationMeasure,
      headingDelta: implementationMeasure.headingY - referenceMeasure.headingY,
      mainWidthDelta: implementationMeasure.mainWidth - referenceMeasure.mainWidth,
    });
    await reference.close();
    await implementation.close();
  }
  await context.close();
}
await browser.close();
await writeFile(resolve(out, 'measurements.json'), JSON.stringify({ metrics, errors }, null, 2));
console.log(JSON.stringify({ metrics, errors }));
if (
  errors.length ||
  metrics.some(
    (m) => m.implementation.overflow > 0 || !m.implementation.title || m.mainWidthDelta !== 0
  )
)
  process.exitCode = 1;
